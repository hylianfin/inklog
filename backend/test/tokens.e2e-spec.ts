import { createHmac } from 'node:crypto';
import type { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { eq, sql } from 'drizzle-orm';
import { DrizzleRefreshTokenStore } from '../src/auth/drizzle-refresh-token.store.js';
import type { Database } from '../src/database/database.js';
import { users } from '../src/database/schema.js';
import { createTestApp, type TestApp } from './support/app.js';
import { uploadedBattle } from './support/battles.js';

const PASSWORD = 'correct horse battery';

describe('Tokens of apps (e2e)', () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  // Each from its own address, or the limit per address would come first.
  let address = 0;
  const post = (path: string, body: object) =>
    app
      .http()
      .post(`/api/auth/${path}`)
      .set('X-Forwarded-For', `198.51.100.${++address % 250}`)
      .send(body);
  const logInApp = async (handle: string) =>
    (
      await post('token', {
        email: `${handle}@example.com`,
        password: PASSWORD,
      }).expect(200)
    ).body;
  const withToken = (
    token: string,
    path: string,
    method: 'get' | 'post' | 'delete' = 'get',
  ) =>
    app.http()[method](`/api/${path}`).set('Authorization', `Bearer ${token}`);
  const activity = async (cookie: string) =>
    (
      await app
        .http()
        .get('/api/v1/account/activity')
        .set('Cookie', cookie)
        .expect(200)
    ).body;

  it('sign someone in, but keep out of their account settings', async () => {
    await app.signUp('callie');
    const { tokenType, accessToken, expiresIn } = await logInApp('callie');
    expect({ tokenType, expiresIn }).toEqual({
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    const { body } = await withToken(accessToken, 'v1/players/me').expect(200);
    expect(body.handle).toBe('callie');
    await withToken(accessToken, 'v1/battles', 'post')
      .send({ replayCode: 'RAAABBBBCCCCDDDD' })
      .expect(201);

    for (const path of [
      'v1/account/sessions',
      'v1/account/activity',
      'auth/api-key',
      'v1/admin/overview',
    ]) {
      await withToken(accessToken, path).expect(401);
    }
    await withToken(accessToken, 'v1/account', 'delete')
      .send({ password: PASSWORD })
      .expect(401);
    await withToken(accessToken, 'auth/api-key/reset', 'post').expect(401);
  });

  it("don't work once anything about them was changed", async () => {
    await app.signUp('marie');
    const { accessToken } = await logInApp('marie');
    const [header, payload, signature] = accessToken.split('.');
    const encode = (value: object) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const otherKey = createHmac('sha256', 'a guess')
      .update(`${header}.${payload}`)
      .digest('base64url');
    const forged = [
      `${header}.${encode({ ...claims, exp: claims.exp + 1e6 })}.${signature}`,
      `${encode({ alg: 'none', typ: 'at+jwt' })}.${payload}.x`,
      `${header}.${payload}.${otherKey}`,
    ];
    for (const token of forged) {
      await withToken(token, 'v1/players/me').expect(401);
    }
    // They name nobody, and hold nothing private.
    expect(Object.keys(claims).sort()).not.toContain('email');
  });

  it('are renewed once, and end if a stolen one is used too', async () => {
    const cookie = await app.signUp('agent4');
    const first = await logInApp('agent4');
    const refresh = (refreshToken: string) =>
      post('token/refresh', { refreshToken });
    const { body: second } = await refresh(first.refreshToken).expect(200);
    expect(second.refreshToken).not.toBe(first.refreshToken);
    await withToken(second.accessToken, 'v1/players/me').expect(200);

    await refresh(first.refreshToken).expect(401);
    await refresh(second.refreshToken).expect(401);
    await vi.waitFor(async () =>
      expect((await activity(cookie))[0]).toMatchObject({
        action: 'token-reused',
      }),
    );
    await refresh('made up').expect(401);
  });

  it('end when the app logs out, or the password changes', async () => {
    const cookie = await app.signUp('agent8');
    const [one, two] = [await logInApp('agent8'), await logInApp('agent8')];
    const refresh = ({ refreshToken }: { refreshToken: string }) =>
      post('token/refresh', { refreshToken });
    await post('token/revoke', { refreshToken: one.refreshToken }).expect(204);
    await post('token/revoke', { refreshToken: 'made up' }).expect(204);
    await refresh(one).expect(401);

    await app
      .http()
      .put('/api/v1/account/password')
      .set('Cookie', cookie)
      .send({ current: PASSWORD, next: 'something else entirely' })
      .expect(204);
    await refresh(two).expect(401);
  });

  it("don't get suspended players in", async () => {
    await app.signUp('barred');
    const { accessToken } = await logInApp('barred');
    await app.db
      .update(users)
      .set({ suspendedAt: new Date() })
      .where(eq(users.handle, 'barred'));
    await withToken(accessToken, 'v1/players/me').expect(401);
    await post('token', {
      email: 'barred@example.com',
      password: PASSWORD,
    }).expect(403);
  });

  it('leave uploader keys working', async () => {
    const cookie = await app.signUp('uploads');
    const key = await app.apiKey(cookie);
    await app.upload(key, uploadedBattle()).expect(201);
    // A key only uploads.
    await withToken(key, 'v1/players/me').expect(401);
  });
});

// The library's own rules for storing refresh tokens, races included.
describe('Refresh token storage (e2e)', () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
    // It makes up its own players, such as "user-1".
    await app.db.execute(
      sql`alter table inklog.token_families
        drop constraint token_families_user_id_users_id_fkey,
        alter column user_id type text`,
    );
  });
  afterAll(() => app.close());

  const storage = { registerSource: () => {} };
  const contract = authenticationStoreContract(
    () => ({
      refreshTokens: new DrizzleRefreshTokenStore(
        app.db as unknown as Database,
        storage as unknown as AuthenticationStorage,
      ),
    }),
    { contracts: ['refreshTokens'], concurrent: true },
  );
  it.each(contract)('$name', (testCase) => testCase.run());
});
