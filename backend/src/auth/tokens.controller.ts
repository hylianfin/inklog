import {
  Body,
  Controller,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AuthenticationEvents,
  Public,
  RefreshTokenError,
  TokenService,
  type TokenPair,
} from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service.js';
import {
  refreshSchema,
  signInSchema,
  type RefreshDto,
  type SignInDto,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';
import { refuseSuspended } from './suspended.js';

/**
 * Logging in for apps, which don't keep cookies. The access token is a JWT that
 * works for 15 minutes. The refresh token gets the next one, once: if it's ever
 * used twice, someone else has it too, and both are logged out.
 *
 * These tokens can't change how someone gets into their account. That takes the
 * website: see AccountController.
 */
@Public()
@Controller('auth/token')
@Throttle({ default: { limit: 20, ttl: 60_000 } })
export class TokensController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
    events: AuthenticationEvents,
  ) {
    events.events$.subscribe((event) => {
      if (event.type === 'refresh-token-reused') {
        void this.audit.record('token-reused', event.userId);
      }
    });
  }

  @Post()
  @HttpCode(200)
  async issue(@Body({ schema: signInSchema }) body: SignInDto) {
    const user = await this.credentials.verify(body.email, body.password);
    if (!user) {
      throw new UnauthorizedException('Wrong email or password');
    }
    refuseSuspended(user);
    const pair = await this.tokens.issue(user.id, { method: 'password' });
    await this.audit.record('sign-in', user.id, { method: 'app' });
    return toView(pair);
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Body({ schema: refreshSchema }) body: RefreshDto) {
    try {
      return toView(await this.tokens.refresh(body.refreshToken));
    } catch (error) {
      if (error instanceof RefreshTokenError) {
        throw new UnauthorizedException('Log in again');
      }
      throw error;
    }
  }

  /** Logs the app out. Says the same about a token that never existed. */
  @Post('revoke')
  @HttpCode(204)
  async revoke(@Body({ schema: refreshSchema }) body: RefreshDto) {
    await this.tokens.revoke(body.refreshToken);
  }
}

const toView = ({ accessToken, refreshToken, expiresIn }: TokenPair) => ({
  tokenType: 'Bearer',
  accessToken,
  expiresIn,
  refreshToken,
});
