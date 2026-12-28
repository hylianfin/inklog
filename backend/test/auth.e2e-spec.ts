import { eq } from 'drizzle-orm';
import { apiKeys, users } from '../src/database/schema.js';
import { createTestApp, sessionCookie, type TestApp } from './support/app.js';
import { uploadedBattle } from './support/battles.js';

describe('Accounts (e2e)', () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterEach(() => vi.unstubAllGlobals());
  afterAll(() => app.close());

  const me = (cookie: string) =>
    app.http().get('/api/v1/players/me').set('Cookie', cookie);

  describe('with a password', () => {
    it('signs up, out and in again', async () => {
      const cookie = await app.signUp('callie');
      await me(cookie).expect(200);
      await app
        .http()
        .post('/api/auth/sign-out')
        .set('Cookie', cookie)
        .expect(204);
      await me(cookie).expect(401);

      const response = await app
        .http()
        .post('/api/auth/sign-in')
        .send({
          email: 'Callie@Example.com',
          password: 'correct horse battery',
        })
        .expect(200);
      expect(JSON.stringify(response.body)).not.toMatch(/password|scrypt/i);
      await me(sessionCookie(response)).expect(200);
    });

    it('gives the same answer for a wrong password and an unknown email', async () => {
      await app.signUp('marie');
      const attempt = (email: string) =>
        app
          .http()
          .post('/api/auth/sign-in')
          .send({ email, password: 'not the password' })
          .expect(401);
      const wrong = await attempt('marie@example.com');
      const unknown = await attempt('nobody@example.com');
      expect(wrong.body).toEqual(unknown.body);
    });

    it('refuses a name or an email that is taken, and reserved names', async () => {
      await app.signUp('pearl');
      const age = await app.ageCookie();
      const signUp = (handle: string, email: string) =>
        app
          .http()
          .post('/api/auth/sign-up')
          .set('Cookie', age)
          .send({ handle, email, password: 'correct horse battery' });
      const name = await signUp('Pearl', 'other@example.com').expect(409);
      expect(name.body.message).toMatch(/name/);
      const email = await signUp('pearl2', 'PEARL@example.com').expect(409);
      expect(email.body.message).toMatch(/email/);
      await signUp('me', 'me@example.com').expect(400);
    });

    it('changes the password, and signs out other browsers', async () => {
      const cookie = await app.signUp('cuttlefish');
      const change = (current: string) =>
        app
          .http()
          .put('/api/v1/account/password')
          .set('Cookie', cookie)
          .send({ current, next: 'a brand new password' });
      await change('wrong').expect(400);
      const response = await change('correct horse battery').expect(204);
      await me(cookie).expect(401);
      await me(sessionCookie(response)).expect(200);
      const signIn = (password: string) =>
        app
          .http()
          .post('/api/auth/sign-in')
          .send({ email: 'cuttlefish@example.com', password });
      await signIn('correct horse battery').expect(401);
      await signIn('a brand new password').expect(200);
    });

    it('changes the email address, with the password', async () => {
      const cookie = await app.signUp('bigbun');
      const change = (body: object) =>
        app
          .http()
          .put('/api/v1/account/email')
          .set('Cookie', cookie)
          .send(body);
      const password = 'correct horse battery';
      await change({ email: 'new@example.com' }).expect(400);
      await change({ email: 'callie@example.com', password }).expect(409);
      await change({ email: 'New@Example.com', password }).expect(204);
      const { body } = await me(cookie).expect(200);
      expect(body).toMatchObject({
        email: 'new@example.com',
        hasPassword: true,
        hasDiscord: false,
      });
    });

    it('deletes an account with everything in it', async () => {
      const cookie = await app.signUp('octavio');
      const key = await app.apiKey(cookie);
      const { body } = await app.upload(key, uploadedBattle()).expect(201);
      const remove = (password?: string) =>
        app
          .http()
          .delete('/api/v1/account')
          .set('Cookie', cookie)
          .send(password && { password });
      // An open browser isn't enough.
      await remove().expect(400);
      await remove('wrong').expect(400);
      await remove('correct horse battery').expect(204);
      await me(cookie).expect(401);
      await app.upload(key, uploadedBattle()).expect(401);
      await app.http().get('/api/v1/players/octavio').expect(404);
      await app.http().get(`/api/v1/battles/${body.id}`).expect(404);
    });

    it('asks for an age first, and sticks to a "no"', async () => {
      const signUp = (cookie: string) =>
        app.http().post('/api/auth/sign-up').set('Cookie', cookie).send({
          handle: 'harmony',
          email: 'harmony@example.com',
          password: 'correct horse battery',
        });
      const answer = (year: number, cookie = '') =>
        app
          .http()
          .post('/api/auth/age')
          .set('Cookie', cookie)
          .send({ year, month: 1 })
          .expect(200);
      await signUp('').expect(403);

      const child = await answer(new Date().getUTCFullYear() - 10);
      expect(child.body).toEqual({ allowed: false });
      const no = sessionCookie(child);
      await signUp(no).expect(403);
      // Going back and trying another year doesn't help.
      expect((await answer(1990, no)).body).toEqual({ allowed: false });

      const adult = await answer(1990);
      expect(adult.body).toEqual({ allowed: true });
      // The cookie doesn't give away when they were born.
      expect(sessionCookie(adult)).toBe('inklog_age=yes');
      await signUp(sessionCookie(adult)).expect(201);
    });

    it('allows symbols from the game in a handle, such as ☆', async () => {
      const cookie = await app.signUp('agent1');
      const rename = (handle: string) =>
        app
          .http()
          .patch('/api/v1/players/me')
          .set('Cookie', cookie)
          .send({ handle });
      for (const handle of ['☆☆☆', '☆admin☆', 'a☆', 'agent⭐', 'agent/1']) {
        await rename(handle).expect(400);
      }
      // With the mark that phones add after ♥.
      const { body } = await rename('☆Agent1♥\ufe0f').expect(200);
      expect(body.handle).toBe('☆agent1♥');
      const profile = await app
        .http()
        .get(`/api/v1/players/${encodeURIComponent('☆agent1♥')}`)
        .expect(200);
      expect(profile.body).toMatchObject({ handle: '☆agent1♥' });
      // Without the symbols it's another name, and free again.
      await app.http().get('/api/v1/players/agent1').expect(404);

      const { body: found } = await app
        .http()
        .get('/api/v1/players')
        .query({ search: 'agent1' })
        .expect(200);
      expect(found).toEqual([expect.objectContaining({ handle: '☆agent1♥' })]);
    });

    it("refuses requests from another website's page", async () => {
      const cookie = await app.signUp('marina');
      await app
        .http()
        .post('/api/auth/api-key/reset')
        .set('Cookie', cookie)
        .set('Origin', 'https://evil.example')
        .expect(403);
      await app
        .http()
        .post('/api/auth/api-key/reset')
        .set('Cookie', cookie)
        .set('Origin', 'http://localhost:3000')
        .expect(200);
    });
  });

  describe('with Discord', () => {
    const signIn = async (user: object, age = '') => {
      vi.stubGlobal('fetch', async (input: string | URL | Request) => {
        const url = input instanceof Request ? input.url : String(input);
        if (url === 'https://discord.com/api/oauth2/token') {
          return Response.json({ access_token: 'token', token_type: 'Bearer' });
        }
        if (url === 'https://discord.com/api/users/@me') {
          return Response.json(user);
        }
        throw new Error(`unexpected request to ${url}`);
      });
      const start = await app
        .http()
        .get('/api/auth/discord/login?redirectTo=/battles')
        .expect(302);
      const authorize = new URL(start.headers.location);
      expect(authorize.origin + authorize.pathname).toBe(
        'https://discord.com/oauth2/authorize',
      );
      expect(authorize.searchParams.get('redirect_uri')).toBe(
        'http://localhost:3000/api/auth/discord/callback',
      );
      const state = authorize.searchParams.get('state')!;
      return app
        .http()
        .get('/api/auth/discord/callback')
        .query({ code: 'code', state })
        .set('Cookie', [sessionCookie(start), age].filter(Boolean).join('; '));
    };

    it('creates an account on the first visit and finds it on the next', async () => {
      const user = {
        id: '80351110224678912',
        username: 'big.man',
        global_name: 'Big Man',
        avatar: 'abc123',
        email: 'bigman@example.com',
        verified: true,
      };
      // Not before they've said when they were born.
      const early = await signIn(user);
      expect(early.status).toBe(302);
      expect(early.headers.location).toBe('/signup?from=discord');
      await me(sessionCookie(early)).expect(401);

      const first = await signIn(user, await app.ageCookie());
      expect(first.status).toBe(302);
      expect(first.headers.location).toBe('/battles');
      const profile = await me(sessionCookie(first)).expect(200);
      expect(profile.body).toMatchObject({
        handle: 'big_man',
        displayName: 'Big Man',
        avatarUrl:
          'https://cdn.discordapp.com/avatars/80351110224678912/abc123.png',
        hasPassword: false,
        hasDiscord: true,
      });

      const second = await signIn({ ...user, email: 'moved@example.com' });
      const again = await me(sessionCookie(second)).expect(200);
      expect(again.body.handle).toBe('big_man');
    });

    it("doesn't take over a password account whose email was never verified", async () => {
      await app.signUp('shiver');
      const response = await signIn({
        id: '2',
        username: 'someone',
        email: 'shiver@example.com',
        verified: true,
      });
      expect(response.status).toBe(403);
    });

    it('refuses a Discord account without a verified email', async () => {
      const response = await signIn({
        id: '3',
        username: 'frye',
        email: 'frye@example.com',
        verified: false,
      });
      expect(response.status).toBe(403);
    });

    it('refuses a suspended account', async () => {
      const user = {
        id: '4',
        username: 'suspended_squid',
        email: 'suspended@example.com',
        verified: true,
      };
      await signIn(user, await app.ageCookie());
      await app.db
        .update(users)
        .set({ suspendedAt: new Date() })
        .where(eq(users.email, 'suspended@example.com'));
      expect((await signIn(user)).status).toBe(403);
    });

    it('has no other provider', () =>
      app.http().get('/api/auth/google/login').expect(404));
  });

  describe('API keys', () => {
    it('are one per player, always there, and only change by a reset', async () => {
      const cookie = await app.signUp('sheldon');
      const show = () =>
        app.http().get('/api/auth/api-key').set('Cookie', cookie).expect(200);
      // Two tabs opened at once don't get two keys.
      const [first, second] = await Promise.all([show(), show()]);
      const { key } = first.body;
      expect(key).toMatch(/^[\w-]{43}$/);
      expect(second.body.key).toBe(key);
      expect(first.body.lastUsedAt).toBeNull();
      await app.upload(key, uploadedBattle()).expect(201);
      const later = await show();
      expect(later.body).toMatchObject({
        key,
        lastUsedAt: expect.any(String),
      });
      // The database can't give the key away.
      const rows = await app.db.select().from(apiKeys);
      expect(JSON.stringify(rows)).not.toContain(key);

      const reset = await app
        .http()
        .post('/api/auth/api-key/reset')
        .set('Cookie', cookie)
        .expect(200);
      expect(reset.body.key).toMatch(/^[\w-]{43}$/);
      expect(reset.body.key).not.toBe(key);
      expect(reset.body.lastUsedAt).toBeNull();
      expect((await show()).body.key).toBe(reset.body.key);
      await app.upload(key, uploadedBattle()).expect(401);
      await app.upload(reset.body.key, uploadedBattle()).expect(201);

      const other = await app.apiKey(await app.signUp('ammoses'));
      expect(other).not.toBe(reset.body.key);
      await app.http().get('/api/auth/api-key').expect(401);
      await app.http().post('/api/auth/api-key/reset').expect(401);
      await app
        .http()
        .post('/api/auth/api-keys')
        .set('Cookie', cookie)
        .send({ name: 'second' })
        .expect(404);
    });

    it('only work for uploading', async () => {
      const key = await app.apiKey(await app.signUp('murch'));
      for (const path of ['v1/players/me', 'v1/feed', 'auth/api-key']) {
        await app
          .http()
          .get(`/api/${path}`)
          .set('Authorization', `Bearer ${key}`)
          .expect(401);
      }
    });
  });
});
