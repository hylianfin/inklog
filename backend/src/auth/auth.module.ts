import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AccountController } from './account.controller.js';
import { AccountLinker } from './account-linker.js';
import { ApiKeyAuth } from './api-key-auth.provider.js';
import { ApiKeyController } from './api-keys.controller.js';
import { PasswordAttempts } from './attempts.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { DrizzleAuthenticationStore } from './drizzle-authentication.store.js';
import { DrizzleRefreshTokenStore } from './drizzle-refresh-token.store.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { KeyCheckController } from './key-check.controller.js';
import { SessionAuth } from './session-auth.provider.js';
import { TokensController } from './tokens.controller.js';

@Module({
  imports: [UsersModule],
  // ApiKeyController first: its fixed path would otherwise lose to
  // AuthController's `:provider` routes.
  controllers: [
    ApiKeyController,
    TokensController,
    AuthController,
    AccountController,
    KeyCheckController,
  ],
  providers: [
    SessionAuth,
    JwtAuth,
    ApiKeyAuth,
    PasswordAttempts,
    CredentialsService,
    AccountLinker,
    DrizzleAuthenticationStore,
    DrizzleRefreshTokenStore,
  ],
})
export class AuthModule {}
