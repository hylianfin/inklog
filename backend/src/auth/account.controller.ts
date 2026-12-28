import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Put,
} from '@nestjs/common';
import {
  Authenticate,
  CurrentSession,
  CurrentUser,
  SessionService,
  SignInService,
  TokenService,
  type SessionRecord,
} from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  type ChangeEmailDto,
  type ChangePasswordDto,
  type DeleteAccountDto,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';
import { SessionAuth } from './session-auth.provider.js';

const carefully = { default: { limit: 10, ttl: 60_000 } };

/**
 * How someone gets into their account. Only for the website: the token of an
 * app that was stolen shouldn't be enough to take over the account.
 */
@Authenticate({ providers: [SessionAuth] })
@Controller('v1/account')
export class AccountController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly signInService: SignInService,
    private readonly sessions: SessionService,
    private readonly tokens: TokenService,
    private readonly users: UsersRepository,
    private readonly audit: AuditService,
  ) {}

  /** Logs out every other browser and app. */
  @Put('password')
  @HttpCode(204)
  @Throttle(carefully)
  async changePassword(
    @CurrentUser() user: User,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordDto,
  ) {
    await this.credentials.changePassword(user, body);
    await this.signInService.signOutEverywhere(user.id);
    await this.signInService.signIn(user.id, { method: 'password' });
    await this.audit.record('password-changed', user.id);
  }

  @Put('email')
  @HttpCode(204)
  @Throttle(carefully)
  async changeEmail(
    @CurrentUser() user: User,
    @Body({ schema: changeEmailSchema }) body: ChangeEmailDto,
  ) {
    await this.credentials.changeEmail(user, body);
    await this.audit.record('email-changed', user.id);
  }

  /** The browsers that are logged in. */
  @Get('sessions')
  async listSessions(
    @CurrentUser('id') userId: string,
    @CurrentSession() current: SessionRecord,
  ) {
    const sessions = await this.sessions.list(userId);
    return sessions
      .sort((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime())
      .map(({ id, createdAt, lastActiveAt, metadata }) => ({
        id,
        isCurrent: id === current.id,
        createdAt,
        lastActiveAt,
        userAgent: metadata?.userAgent ?? null,
        network: metadata?.network ?? null,
      }));
  }

  /** Logs out one browser. */
  @Delete('sessions/:id')
  @HttpCode(204)
  async endSession(@CurrentUser('id') userId: string, @Param('id') id: string) {
    if (!(await this.sessions.revoke(id, { userId }))) {
      throw new NotFoundException('That browser is already logged out');
    }
    await this.audit.record('session-ended', userId);
  }

  /** Logs out every other browser, and all apps. */
  @Delete('sessions')
  @HttpCode(204)
  async endOtherSessions(
    @CurrentUser('id') userId: string,
    @CurrentSession() current: SessionRecord,
  ) {
    await this.sessions.revokeAll(userId, { except: current.id });
    await this.tokens.revokeAll(userId);
    await this.audit.record('sessions-ended', userId);
  }

  /** What happened to the account lately. */
  @Get('activity')
  activity(@CurrentUser('id') userId: string) {
    return this.audit.list(userId);
  }

  @Delete()
  @HttpCode(204)
  @Throttle(carefully)
  async remove(
    @CurrentUser() user: User,
    // A browser that sends no body at all sends no password either.
    @Body({ schema: deleteAccountSchema.optional() })
    body: DeleteAccountDto | undefined,
  ) {
    await this.credentials.confirm(user, body?.password);
    await this.signInService.signOut();
    await this.users.remove(user.id);
    await this.audit.record('account-deleted', null);
  }
}
