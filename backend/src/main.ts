import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { configureApp } from './configure-app.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  const config: ConfigService<Env, true> = app.get(ConfigService);
  const port = config.get('PORT', { infer: true });
  if (process.env.VERCEL) {
    // Vercel passes requests on itself, and doesn't find a server that only
    // listens on one address.
    await app.listen(port);
  } else {
    await app.listen(port, config.get('HOST', { infer: true }));
  }
}
// Not awaited: Vercel waits for this file to load before it lets the server
// start listening.
void bootstrap();
