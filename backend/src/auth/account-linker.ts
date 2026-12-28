import { AsyncLocalStorage } from 'node:async_hooks';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import {
  AuthenticationRegistry,
  OidcAccountResolver,
  type OAuthTokens,
  type OidcProfile,
  type OidcResolveContext,
} from '@nestjs/authentication';
import { AuditService } from '../audit/audit.service.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import { refuseSuspended } from './suspended.js';

/** Someone logs in with Discord who hasn't signed up, or not said their age. */
export class NoAccountYet extends ForbiddenException {
  constructor() {
    super('Sign up first');
  }
}

/** Decides which InkLog account a Discord account signs in to. */
@Injectable()
export class AccountLinker extends OidcAccountResolver {
  private readonly mayCreate = new AsyncLocalStorage<boolean>();

  constructor(
    private readonly users: UsersRepository,
    private readonly audit: AuditService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('oidc', this);
  }

  /** Finishes a login, which only makes an account if `allowed`. */
  withNewAccounts<T>(allowed: boolean, finish: () => Promise<T>): Promise<T> {
    return this.mayCreate.run(allowed, finish);
  }

  async resolveUser(
    profile: OidcProfile,
    _tokens: OAuthTokens,
    { linkTo }: OidcResolveContext,
  ): Promise<User | null> {
    const { provider, subject } = profile;
    const linked = await this.users.findByIdentity(provider, subject);

    if (linkTo) {
      const user = linkTo as User;
      if (linked && linked.id !== user.id) {
        throw new ConflictException(
          'This Discord account is connected to another InkLog account',
        );
      }
      await this.users.linkIdentity(user.id, provider, subject);
      await this.audit.record('discord-connected', user.id);
      return user;
    }
    if (linked) {
      refuseSuspended(linked);
      await this.audit.record('sign-in', linked.id, { method: 'discord' });
      return linked;
    }

    // First visit. Only trust an address that Discord has verified, or anyone
    // could claim any account.
    if (!profile.email || !profile.emailVerified) {
      throw new ForbiddenException(
        'Verify your email address in Discord, then try again',
      );
    }
    const existing = await this.users.findByEmail(profile.email);
    // Someone else could have signed up with this address and a password of
    // their own, and would then share the account.
    if (existing && !existing.emailVerified) {
      throw new ForbiddenException(
        'Sign in with your password first, then connect Discord',
      );
    }
    if (existing) {
      refuseSuspended(existing);
    }
    const user = existing ?? (await this.signUp(profile, profile.email));
    await this.users.linkIdentity(user.id, provider, subject);
    await this.audit.record(existing ? 'sign-in' : 'sign-up', user.id, {
      method: 'discord',
    });
    return user;
  }

  private async signUp(profile: OidcProfile, email: string): Promise<User> {
    if (!this.mayCreate.getStore()) {
      throw new NoAccountYet();
    }
    const { username = '' } = profile.claims as { username?: string };
    return this.users.create({
      email,
      emailVerified: true,
      handle: await this.users.suggestHandle(username),
      displayName: (profile.name ?? 'Player').slice(0, 40),
      avatarUrl: profile.picture,
    });
  }
}
