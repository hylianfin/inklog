import { PGlite } from '@electric-sql/pglite';
import { getDrizzleToken } from '@nestjs/drizzle';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { encode } from '@msgpack/msgpack';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { StatinkClient } from '../../src/imports/statink.client.js';

class QuickStatinkClient extends StatinkClient {
  protected override readonly delayMs = 0;
}

/** The whole app on its own in-memory Postgres, with the real migrations. */
export async function createTestApp() {
  const client = new PGlite();
  const db = drizzle({ client });
  await migrate(db, { migrationsFolder: './drizzle' });

  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(getDrizzleToken())
    .useValue(db)
    .overrideProvider(StatinkClient)
    .useClass(QuickStatinkClient)
    .compile();
  const app = configureApp(
    module.createNestApplication<NestExpressApplication>({ logger: false }),
  );
  await app.init();
  const http = () => request(app.getHttpServer());
  const ageCookie = async (year = 2000) =>
    sessionCookie(
      await http().post('/api/auth/age').send({ year, month: 1 }).expect(200),
    );

  return {
    db,
    http,
    /** The cookie of a browser that said when its user was born. */
    ageCookie,
    /** Signs someone up, and returns the cookie of their session. */
    async signUp(handle: string) {
      const response = await http()
        .post('/api/auth/sign-up')
        .set('Cookie', await ageCookie())
        .send({
          handle,
          email: `${handle}@example.com`,
          password: 'correct horse battery',
        })
        .expect(201);
      return sessionCookie(response);
    },
    async apiKey(cookie: string): Promise<string> {
      const response = await http()
        .get('/api/auth/api-key')
        .set('Cookie', cookie)
        .expect(200);
      return response.body.key;
    },
    /** Uploads a battle the way s3s does. */
    upload(key: string, battle: object) {
      return http()
        .post('/api/v3/battle')
        .set('Authorization', `Bearer ${key}`)
        .set('Content-Type', 'application/x-msgpack')
        .send(Buffer.from(encode(battle)));
    },
    async close() {
      await app.close();
      if (!client.closed) {
        await client.close();
      }
    },
  };
}
export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

/** The cookies a browser would keep: for each name, the last one set. */
export function sessionCookie(response: request.Response): string {
  const cookies = new Map<string, string>();
  for (const header of [response.headers['set-cookie'] ?? []].flat()) {
    const [name, value] = header.split(';')[0].split('=');
    cookies.set(name, value);
  }
  return [...cookies].map(([name, value]) => `${name}=${value}`).join('; ');
}
