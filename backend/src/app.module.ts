import { randomBytes } from 'node:crypto';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module.js';
import { AnnouncementsModule } from './announcements/announcements.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { discord } from './auth/discord.js';
import { BattlesModule } from './battles/battles.module.js';
import { CatalogController } from './catalog/catalog.controller.js';
import { UploaderListsController } from './catalog/uploader-lists.controller.js';
import { validateEnv, type Env } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { ImportsModule } from './imports/imports.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { SalmonModule } from './salmon/salmon.module.js';
import { SiteModule } from './site/site.module.js';
import { SocialModule } from './social/social.module.js';
import { SplashtagsModule } from './splashtags/splashtags.module.js';
import { StatsModule } from './stats/stats.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ limit: 300, ttl: 60_000 }]),
    DatabaseModule,
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const origin = config.get('WEB_ORIGIN', { infer: true });
        const clientId = config.get('DISCORD_CLIENT_ID', { infer: true });
        const clientSecret = config.get('DISCORD_CLIENT_SECRET', {
          infer: true,
        });
        return {
          session: {
            absoluteTtl: '90d',
            idleTtl: '30d',
            trustedOrigins: [new URL(origin).origin],
          },
          // For apps. Only this server signs and checks these.
          accessToken: {
            // A new one at each start is fine while developing: apps then get a
            // new token with their refresh token.
            key:
              config.get('JWT_SECRET', { infer: true }) ??
              randomBytes(32).toString('base64url'),
            issuer: new URL(origin).origin,
            audience: 'inklog-api',
            type: 'at+jwt',
            ttl: '15m',
          },
          refreshToken: { ttl: '30d', absoluteTtl: '90d' },
          oidc: {
            callbackUrl: new URL('/api/auth/:provider/callback', origin).href,
            providers: (name: string) =>
              name === 'discord' && clientId && clientSecret
                ? discord({ clientId, clientSecret })
                : undefined,
          },
        };
      },
    }),
    // Only the admin routes have rules of this kind, and ask for its guard.
    AuthorizationModule.forRoot({ globalGuard: false }),
    AuditModule,
    SiteModule,
    AuthModule,
    BattlesModule,
    SalmonModule,
    ImportsModule,
    StatsModule,
    SocialModule,
    SplashtagsModule,
    ReportsModule,
    AnnouncementsModule,
    AdminModule,
  ],
  controllers: [AppController, CatalogController, UploaderListsController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
