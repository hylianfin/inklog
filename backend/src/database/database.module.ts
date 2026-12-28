import { readFileSync } from 'node:fs';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Env } from '../config/env.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const ca = config.get('DATABASE_CA_CERT', { infer: true });
        return {
          drizzle,
          connection: {
            connectionString: config.get('DATABASE_URL', { infer: true }),
            // Vercel runs several servers at once, and they share the database's
            // connections.
            max: process.env.VERCEL ? 3 : 10,
            ...(ca && {
              ssl: {
                ca: ca.startsWith('-----') ? ca : readFileSync(ca, 'utf8'),
              },
            }),
          },
        };
      },
    }),
  ],
})
export class DatabaseModule {}
