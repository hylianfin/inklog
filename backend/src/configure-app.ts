import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { rememberClient } from './audit/client.js';
import type { Env } from './config/env.js';

/** What main.ts and the e2e tests both need. */
export function configureApp(app: NestExpressApplication) {
  const config: ConfigService<Env, true> = app.get(ConfigService);
  const origin = new URL(config.get('WEB_ORIGIN', { infer: true })).origin;

  app.set('trust proxy', config.get('TRUST_PROXY', { infer: true }));
  app.disable('x-powered-by');
  app.setGlobalPrefix('api');
  app.use(
    safeHeaders(config.get('NODE_ENV', { infer: true }) === 'production'),
  );
  app.use(rememberClient);
  app.useBodyParser('json', { limit: '1mb' });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableCsrfProtection({ trustedOrigins: [origin] });
  app.enableShutdownHooks();
  return app;
}

/** The API only sends data, so a browser shouldn't do anything else with it. */
const safeHeaders =
  (isProduction: boolean) =>
  (_request: Request, response: Response, next: NextFunction) => {
    response.set({
      // Most answers depend on who asks. The catalogue sets its own.
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      ...(isProduction && { 'Strict-Transport-Security': 'max-age=31536000' }),
    });
    next();
  };
