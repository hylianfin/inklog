import { asc, eq, isNull } from 'drizzle-orm';
import { auditLog, users } from '../src/database/schema.js';
import { createTestApp, sessionCookie, type TestApp } from './support/app.js';

const PASSWORD = 'correct horse battery';
const PHONE = 'InkLogApp/1.0 (iPhone)';

describe('Security (e2e)', () => {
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
      .set('User-Agent', PHONE)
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

  describe('passwords', () => {
    const guess = (email: string, password = 'a wrong guess') =>
      post('sign-in', { email, password });

    it("can't be guessed for long, not even from many addresses", async () => {
      const cookie = await app.signUp('target');
      for (let i = 0; i < 10; i++) {
        await guess('target@example.com').expect(401);
      }
      const { body } = await guess('Target@example.com').expect(429);
      expect(body.message).toMatch(/Too many tries. Wait 15 minutes/);
      // Not even the right one, or a guess would show that it was right.
      await guess('target@example.com', PASSWORD).expect(429);
      await post('token', {
        email: 'target@example.com',
        password: PASSWORD,
      }).expect(429);
      // Whoever is logged in stays that way, and can see it happened.
      const actions = (await activity(cookie)).map(
        (entry: any) => entry.action,
      );
      expect(actions[0]).toBe('sign-in-blocked');
      expect(
        actions.filter((action: string) => action === 'sign-in-failed'),
      ).toHaveLength(9);
    });

    it("don't tell which emails have an account", async () => {
      for (let i = 0; i < 10; i++) {
        await guess('nobody@example.com').expect(401);
      }
      await guess('nobody@example.com').expect(429);
    });

    it("can't be ones that everyone guesses", async () => {
      const age = await app.ageCookie();
      const signUp = (password: string) =>
        post('sign-up', {
          handle: 'fresh_squid',
          email: 'fresh@example.com',
          password,
        }).set('Cookie', age);
      for (const password of ['password123', '12345678', 'fresh_squid']) {
        const { body } = await signUp(password).expect(400);
        expect(body.message).toEqual([
          'password: too easy to guess, pick another one',
        ]);
      }
      await signUp('splat my rainmaker').expect(201);
    });
  });

  describe('logins and activity', () => {
    it('show where someone is logged in, and end what they choose', async () => {
      const here = await app.signUp('shiver');
      const elsewhere = async (agent: string) =>
        sessionCookie(
          await app
            .http()
            .post('/api/auth/sign-in')
            .set('User-Agent', agent)
            .set('X-Forwarded-For', '84.12.7.201')
            .send({ email: 'shiver@example.com', password: PASSWORD })
            .expect(200),
        );
      const phone = await elsewhere('Phone');
      const laptop = await elsewhere('Laptop');
      const account = (method: 'get' | 'delete', path: string, cookie = here) =>
        app.http()[method](`/api/v1/account/${path}`).set('Cookie', cookie);
      const isIn = async (cookie: string) =>
        (await app.http().get('/api/v1/players/me').set('Cookie', cookie))
          .status === 200;

      const { body: sessions } = await account('get', 'sessions').expect(200);
      expect(sessions).toHaveLength(3);
      expect(sessions.filter((s: any) => s.isCurrent)).toHaveLength(1);
      const theirs = sessions.find((s: any) => s.userAgent === 'Phone');
      // The network, and not the address.
      expect(theirs).toMatchObject({ network: '84.12.7.0/24' });

      // Nobody else can end it.
      const stranger = await app.signUp('stranger');
      await account('delete', `sessions/${theirs.id}`, stranger).expect(404);
      expect(await isIn(phone)).toBe(true);
      await account('delete', `sessions/${theirs.id}`).expect(204);
      expect(await isIn(phone)).toBe(false);
      expect(await isIn(laptop)).toBe(true);
      await account('delete', 'sessions').expect(204);
      expect(await isIn(laptop)).toBe(false);
      expect(await isIn(here)).toBe(true);
    });

    it('log what matters, without anything secret', async () => {
      const cookie = await app.signUp('frye');
      const key = await app.apiKey(cookie);
      const change = (body: object) =>
        app
          .http()
          .patch('/api/v1/players/me')
          .set('Cookie', cookie)
          .send(body)
          .expect(200);
      await app
        .http()
        .post('/api/auth/api-key/reset')
        .set('Cookie', cookie)
        .expect(200);
      await change({ isPublic: false });
      await change({ bio: 'Not worth a line.' });
      const log = await activity(cookie);
      expect(log.map((entry: any) => [entry.action, entry.details])).toEqual([
        ['profile-private', null],
        ['key-reset', null],
        ['sign-up', { method: 'password' }],
      ]);
      const everything = JSON.stringify(await app.db.select().from(auditLog));
      for (const secret of [key, PASSWORD, 'example.com', '84.12.7.201']) {
        expect(everything).not.toContain(secret);
      }
      await app.http().get('/api/v1/account/activity').expect(401);
    });

    it('goes with the account, except that one was deleted', async () => {
      const cookie = await app.signUp('goner');
      const [{ id }] = await app.db
        .select()
        .from(users)
        .where(eq(users.handle, 'goner'));
      await app
        .http()
        .delete('/api/v1/account')
        .set('Cookie', cookie)
        .send({ password: PASSWORD })
        .expect(204);
      expect(
        await app.db.select().from(auditLog).where(eq(auditLog.userId, id)),
      ).toEqual([]);
      const nobodys = await app.db
        .select()
        .from(auditLog)
        .where(isNull(auditLog.userId))
        .orderBy(asc(auditLog.id));
      expect(nobodys.at(-1)).toMatchObject({
        action: 'account-deleted',
        details: null,
      });
    });

    it('shows admins everything, and what other admins did', async () => {
      const cookie = await app.signUp('boss');
      const pests = await app.signUp('pest');
      const pestsApp = await logInApp('pest');
      await app.db
        .update(users)
        .set({ role: 'admin' })
        .where(eq(users.handle, 'boss'));
      const [pest] = await app.db
        .select()
        .from(users)
        .where(eq(users.handle, 'pest'));
      const admin = (method: 'get' | 'put' | 'delete', path: string) =>
        app.http()[method](`/api/v1/admin/${path}`).set('Cookie', cookie);
      await admin('put', `players/${pest.id}/suspension`).expect(204);
      const refresh = () =>
        post('token/refresh', { refreshToken: pestsApp.refreshToken });
      await refresh().expect(401);
      const { body } = await admin('get', 'log?notable=true').expect(200);
      expect(body.entries[0]).toMatchObject({
        action: 'player-suspended',
        handle: 'boss',
        details: { player: 'pest' },
      });
      expect(
        body.entries.some((entry: any) => entry.action === 'sign-up'),
      ).toBe(false);
      await app.db.insert(auditLog).values(
        Array.from({ length: 60 }, () => ({
          action: 'sign-in' as const,
          userId: pest.id,
        })),
      );
      const { body: all } = await admin('get', 'log').expect(200);
      expect(all.entries).toHaveLength(50);
      const { body: next } = await admin(
        'get',
        `log?before=${all.nextBefore}`,
      ).expect(200);
      expect(next.entries[0].id).toBeLessThan(all.entries.at(-1).id);

      const { accessToken } = await logInApp('boss');
      await withToken(accessToken, 'v1/admin/log').expect(401);

      // Letting them back in doesn't bring their old logins back.
      await admin('delete', `players/${pest.id}/suspension`).expect(204);
      await refresh().expect(401);
      await app
        .http()
        .get('/api/v1/players/me')
        .set('Cookie', pests)
        .expect(401);
      await logInApp('pest');
    });
  });

  describe('answers', () => {
    it("aren't kept by caches, or run by browsers", async () => {
      const { headers } = await app.http().get('/api/v1/battles').expect(200);
      expect(headers).toMatchObject({
        'cache-control': 'no-store',
        'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
        'x-content-type-options': 'nosniff',
      });
      expect(headers).not.toHaveProperty('x-powered-by');
      const catalog = await app.http().get('/api/v1/catalog').expect(200);
      expect(catalog.headers['cache-control']).toMatch(/public/);
    });

    it('refuse uploads that claim to be enormous', async () => {
      const key = await app.apiKey(await app.signUp('bomber'));
      const upload = (body: Buffer) =>
        app
          .http()
          .post('/api/v3/battle')
          .set('Authorization', `Bearer ${key}`)
          .set('Content-Type', 'application/x-msgpack')
          .send(body);
      // Five bytes that announce a list of four billion things.
      await upload(Buffer.from([0xdd, 0xff, 0xff, 0xff, 0xff])).expect(400);
      // It stops listening before all of it has arrived.
      const outcome = await upload(Buffer.alloc(11 * 1024 * 1024)).then(
        ({ status }) => status,
        (error: { code?: string }) => error.code,
      );
      expect([413, 'EPIPE', 'ECONNRESET']).toContain(outcome);
    });
  });
});
