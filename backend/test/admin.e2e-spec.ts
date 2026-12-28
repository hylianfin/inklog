import { eq } from 'drizzle-orm';
import { users } from '../src/database/schema.js';
import { createTestApp, type TestApp } from './support/app.js';
import { uploadedBattle } from './support/battles.js';

describe('Admins (e2e)', () => {
  let app: TestApp;
  const cookies: Record<string, string> = {};
  const ids: Record<string, string> = {};
  let troublesKey: string;

  beforeAll(async () => {
    app = await createTestApp();
    for (const handle of ['boss', 'deputy', 'trouble', 'bystander']) {
      cookies[handle] = await app.signUp(handle);
    }
    for (const handle of ['boss', 'deputy']) {
      await app.db
        .update(users)
        .set({ role: 'admin' })
        .where(eq(users.handle, handle));
    }
    for (const { id, handle } of await app.db.select().from(users)) {
      ids[handle] = id;
    }
    troublesKey = await app.apiKey(cookies.trouble);
    await app.upload(troublesKey, uploadedBattle()).expect(201);
    await app.upload(troublesKey, uploadedBattle()).expect(201);
  });
  afterAll(() => app.close());

  const as = (
    handle: string | null,
    method: 'get' | 'put' | 'patch' | 'delete',
    path: string,
  ) => {
    const request = app.http()[method](`/api/v1/${path}`);
    return handle ? request.set('Cookie', cookies[handle]) : request;
  };
  const signIn = (handle: string) =>
    app
      .http()
      .post('/api/auth/sign-in')
      .send({
        email: `${handle}@example.com`,
        password: 'correct horse battery',
      });

  it('lets in admins only', async () => {
    const routes = [
      ['get', 'admin/overview'],
      ['get', 'admin/players'],
      ['get', 'admin/imports'],
      ['put', `admin/players/${ids.trouble}/suspension`],
      ['delete', `admin/players/${ids.trouble}/suspension`],
      ['delete', `admin/players/${ids.trouble}`],
    ] as const;
    for (const [method, path] of routes) {
      await as(null, method, path).expect(401);
      await as('bystander', method, path).expect(403);
      // An uploader's key isn't a way in, not even an admin's.
      await app
        .http()
        [method](`/api/v1/${path}`)
        .set('Authorization', `Bearer ${troublesKey}`)
        .expect(401);
    }
    await as('trouble', 'get', 'players/me').expect(200);
  });

  it("can't be joined through the profile settings", async () => {
    await as('bystander', 'patch', 'players/me')
      .send({ role: 'admin' })
      .expect(400);
    await as('bystander', 'patch', 'players/me')
      .send({ bio: 'hi', role: 'admin', suspendedAt: null })
      .expect(200);
    const { body } = await as('bystander', 'get', 'players/me').expect(200);
    expect(body.role).toBe('player');
    // Nobody else gets to see who the admins are.
    const boss = await as('bystander', 'get', 'players/boss').expect(200);
    expect(boss.body).not.toHaveProperty('role');
  });

  it('shows the site in numbers, and every account', async () => {
    const { body: overview } = await as('boss', 'get', 'admin/overview');
    expect(overview).toEqual({
      players: 4,
      newPlayers: 4,
      activePlayers: 4,
      suspended: 0,
      battles: 2,
      newBattles: 2,
      imports: 0,
      failedImports: 0,
      openReports: 0,
      databaseBytes: expect.any(Number),
    });
    const find = async (query: string) =>
      (await as('boss', 'get', `admin/players?${query}`).expect(200)).body;
    const all = await find('');
    expect(all.total).toBe(4);
    expect(all.players[0]).not.toHaveProperty('passwordHash');
    const found = await find('search=TROUBLE@example');
    expect(found.players).toEqual([
      expect.objectContaining({
        id: ids.trouble,
        email: 'trouble@example.com',
        role: 'player',
        battles: 2,
        hasPassword: true,
        hasDiscord: false,
        lastActiveAt: expect.any(String),
        suspendedAt: null,
      }),
    ]);
    expect(await find('page=2')).toMatchObject({ total: 4, players: [] });
    expect((await find('search=%25')).total).toBe(0);
  });

  it('suspends someone everywhere, and lets them back in', async () => {
    await as('boss', 'put', `admin/players/${ids.trouble}/suspension`).expect(
      204,
    );
    await as('trouble', 'get', 'players/me').expect(401);
    await app.upload(troublesKey, uploadedBattle()).expect(401);
    const refused = await signIn('trouble').expect(403);
    expect(refused.body.message).toBe('This account is suspended');
    // A wrong password doesn't give away that they are.
    await app
      .http()
      .post('/api/auth/sign-in')
      .send({ email: 'trouble@example.com', password: 'a guess' })
      .expect(401);
    await as(null, 'get', 'players/trouble').expect(403);
    const latest = await as(null, 'get', 'battles').expect(200);
    expect(latest.body.battles).toEqual([]);
    const { body } = await as('boss', 'get', 'admin/overview');
    expect(body.suspended).toBe(1);

    await as(
      'boss',
      'delete',
      `admin/players/${ids.trouble}/suspension`,
    ).expect(204);
    await signIn('trouble').expect(200);
    await app.upload(troublesKey, uploadedBattle()).expect(201);
  });

  it("doesn't let admins act on each other or themselves", async () => {
    for (const handle of ['boss', 'deputy']) {
      const player = `admin/players/${ids[handle]}`;
      await as('boss', 'put', `${player}/suspension`).expect(403);
      await as('boss', 'delete', player).expect(403);
    }
    await as('deputy', 'get', 'players/me').expect(200);
  });

  it('deletes an account with everything in it', async () => {
    const player = `admin/players/${ids.trouble}`;
    await as('boss', 'delete', player).expect(204);
    await as('boss', 'delete', player).expect(404);
    await signIn('trouble').expect(401);
    const { body } = await as('boss', 'get', 'admin/overview');
    expect(body).toMatchObject({ players: 3, battles: 0 });
  });
});
