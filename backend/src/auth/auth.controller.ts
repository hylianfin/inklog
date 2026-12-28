import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Redirect,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import {
  Authenticate,
  CurrentUser,
  OidcService,
  Public,
  SignInService,
} from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuditService } from '../audit/audit.service.js';
import { SiteService } from '../site/site.service.js';
import { AccountLinker, NoAccountYet } from './account-linker.js';
import {
  ageAnswer,
  birthSchema,
  forgetAge,
  isOldEnough,
  rememberAge,
  type BirthDto,
} from './age-check.js';
import {
  signInSchema,
  signUpSchema,
  type SignInDto,
  type SignUpDto,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';
import { refuseSuspended } from './suspended.js';

@Controller('auth')
@Throttle({ default: { limit: 20, ttl: 60_000 } })
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly signInService: SignInService,
    private readonly oidc: OidcService,
    private readonly linker: AccountLinker,
    private readonly audit: AuditService,
    private readonly site: SiteService,
  ) {}

  /**
   * Comes before signing up, with a password or with Discord, so that nothing
   * else is asked of children.
   */
  @Public()
  @Post('age')
  @HttpCode(200)
  checkAge(
    @Body({ schema: birthSchema }) birth: BirthDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const allowed = ageAnswer(request) !== 'no' && isOldEnough(birth);
    rememberAge(request, response, allowed);
    return { allowed };
  }

  @Public()
  @Post('sign-up')
  async signUp(
    @Body({ schema: signUpSchema }) body: SignUpDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (ageAnswer(request) !== 'yes') {
      throw new ForbiddenException('Please start signing up again');
    }
    await this.site.refuseWhileSignUpsPaused();
    const user = await this.credentials.register(body);
    await this.signInService.signIn(user.id, { method: 'password' });
    forgetAge(request, response);
    await this.audit.record('sign-up', user.id, { method: 'password' });
    return user;
  }

  @Public()
  @Post('sign-in')
  @HttpCode(200)
  async signIn(@Body({ schema: signInSchema }) body: SignInDto) {
    const user = await this.credentials.verify(body.email, body.password);
    if (!user) {
      throw new UnauthorizedException('Wrong email or password');
    }
    refuseSuspended(user);
    await this.signInService.signIn(user.id, { method: 'password' });
    await this.audit.record('sign-in', user.id, { method: 'password' });
    return user;
  }

  @Authenticate({ optional: true })
  @Post('sign-out')
  @HttpCode(204)
  async signOut(@CurrentUser('id') userId: string | null) {
    if (await this.signInService.signOut()) {
      await this.audit.record('sign-out', userId ?? null);
    }
  }

  /**
   * "Continue with Discord" is a plain link here. With `?link=true` it connects
   * Discord to the account that's signed in.
   */
  @Public()
  @Get(':provider/login')
  @Redirect()
  login(
    @Param('provider') provider: string,
    @Query('redirectTo') redirectTo?: string,
    @Query('link') link?: string,
  ) {
    return this.oidc.start(provider, { redirectTo, link: link === 'true' });
  }

  @Public()
  @Get(':provider/callback')
  @Redirect()
  async callback(
    @Param('provider') provider: string,
    @Query() query: Record<string, string>,
    @Req() request: Request,
  ) {
    // The sign-up page says so when new accounts are paused.
    const { signUpsPaused } = await this.site.settings();
    try {
      return await this.linker.withNewAccounts(
        !signUpsPaused && ageAnswer(request) === 'yes',
        () => this.oidc.finish(provider, query),
      );
    } catch (error) {
      if (error instanceof NoAccountYet) {
        return { url: '/signup?from=discord' };
      }
      throw error;
    }
  }
}
