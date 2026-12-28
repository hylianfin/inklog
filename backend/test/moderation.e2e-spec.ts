import { eq } from 'drizzle-orm';
import { auditLog, reports, users } from '../src/database/schema.js';
import { createTestApp, type TestApp } from './support/app.js';
import { uploadedBattle } from './support/battles.js';

describe('Running the site (e2e)', () => {
  let app: TestApp;
  const cookies: Record<string, string> = {};
  const ids: Record<string, string> = {};
  const keys: Record<string, string> = {};

  beforeAll(async () => {
    app = await createTestApp();
    for (const handle of ['boss', 'deputy', 'writer']) {
      cookies[handle] = await app.signUp(handle);
      keys[handle] = await app.apiKey(cookies[handle]);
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
  });
  afterAll(() => app.close());

  const as = (
    handle: string | null,
    method: 'get' | 'post' | 'put' | 'patch' | 'delete',
    path: string,
  ) => {
    const request = app.http()[method](`/api/v1/${path}`);
    return handle ? request.set('Cookie', cookies[handle]) : request;
  };
  const uploadAs = async (handle: string, battle = {}): Promise<string> => {
    const { body } = await app
      .upload(keys[handle], uploadedBattle(battle))
      .expect(201);
    return body.id;
  };

  it('lets in admins only', async () => {
    const id = ids.writer;
    const routes = [
      ['get', 'daily'],
      ['get', 'players/writer'],
      ['delete', `players/${id}/sessions`],
      ['delete', `players/${id}/profile`],
      ['get', 'battles'],
      ['delete', `battles/${id}`],
      ['delete', `battles/${id}/note`],
      ['get', 'hidden'],
      ['put', 'hidden'],
      ['delete', 'hidden'],
      ['get', 'reports'],
      ['get', `reports/${id}`],
      ['put', `reports/${id}/outcome`],
      ['delete', `reports/${id}/outcome`],
      ['patch', 'site'],
      ['get', 'announcements'],
      ['post', 'announcements'],
      ['put', `announcements/${id}`],
      ['delete', `announcements/${id}`],
    ] as const;
    for (const [method, path] of routes) {
      await as(null, method, `admin/${path}`).expect(401);
      await as('writer', method, `admin/${path}`).expect(403);
      await app
        .http()
        [method](`/api/v1/admin/${path}`)
        .set('Authorization', `Bearer ${keys.boss}`)
        .expect(401);
    }
  });

  it('counts what was added each day, and how full the database is', async () => {
    await uploadAs('writer');
    const { body: days } = await as('boss', 'get', 'admin/daily').expect(200);
    expect(days).toHaveLength(30);
    expect(days.at(-1)).toEqual({
      day: new Date().toISOString().slice(0, 10),
      players: 3,
      battles: 1,
    });
    expect(days[0]).toMatchObject({ players: 0, battles: 0 });
    const { body } = await as('boss', 'get', 'admin/overview').expect(200);
    expect(body.databaseBytes).toBeGreaterThan(0);
  });

  it('shows more about an account, and logs it out everywhere', async () => {
    const player = `admin/players/${ids.writer}`;
    const { body } = await as('boss', 'get', 'admin/players/Writer').expect(
      200,
    );
    expect(body).toMatchObject({ bio: null, browsers: 1, apps: 0 });
    // The same as in the list of accounts.
    const { body: list } = await as(
      'boss',
      'get',
      'admin/players?search=writer',
    ).expect(200);
    expect(body.account).toEqual(list.players[0]);
    expect(body.account.id).toBe(ids.writer);
    await as('boss', 'get', 'admin/players/nobody').expect(404);
    expect(body.key).toEqual({
      createdAt: expect.any(String),
      lastUsedAt: expect.any(String),
    });
    expect(body.activity.at(-1).action).toBe('sign-up');

    await as('boss', 'delete', `${player}/sessions`).expect(204);
    await as('writer', 'get', 'players/me').expect(401);
    const { headers } = await app
      .http()
      .post('/api/auth/sign-in')
      .send({
        email: 'writer@example.com',
        password: 'correct horse battery',
      })
      .expect(200);
    cookies.writer = headers['set-cookie'][0].split(';')[0];

    await as('writer', 'patch', 'players/me')
      .send({ displayName: 'Rude Name', bio: 'rude' })
      .expect(200);
    await as('boss', 'delete', `${player}/profile`).expect(204);
    const profile = await as(null, 'get', 'players/writer').expect(200);
    expect(profile.body).toMatchObject({ displayName: 'writer', bio: null });

    // Admins still can't act on each other.
    const deputy = `admin/players/${ids.deputy}`;
    await as('boss', 'delete', `${deputy}/sessions`).expect(403);
    await as('boss', 'delete', `${deputy}/profile`).expect(403);
  });

  it('finds public battles, and removes one or only its note', async () => {
    const id = await uploadAs('writer');
    await as('writer', 'patch', `battles/${id}`)
      .send({ note: 'rude', privateNote: 'mine alone', tags: ['rude'] })
      .expect(200);
    const find = async (query: string): Promise<{ id: string }[]> =>
      (await as('boss', 'get', `admin/battles?${query}`).expect(200)).body
        .battles;
    const [found, ...others] = await find('written=true&player=WRIT');
    expect(others).toEqual([]);
    expect(found).toMatchObject({ id, note: 'rude', tags: ['rude'] });
    expect(JSON.stringify(found)).not.toContain('mine alone');
    expect(await find('player=%25')).toEqual([]);

    await as('boss', 'delete', `admin/battles/${id}/note`).expect(204);
    expect(await find('written=true')).toEqual([]);
    const { body } = await as('writer', 'get', `battles/${id}`).expect(200);
    expect(body).toMatchObject({ note: null, privateNote: 'mine alone' });

    await as('writer', 'patch', 'players/me').send({ isPublic: false });
    expect(await find('player=writer')).toEqual([]);
    await as('writer', 'patch', 'players/me').send({ isPublic: true });

    await as('boss', 'delete', `admin/battles/${id}`).expect(204);
    await as('boss', 'delete', `admin/battles/${id}`).expect(404);
    await as('writer', 'get', `battles/${id}`).expect(404);

    const deputys = await uploadAs('deputy');
    await as('boss', 'delete', `admin/battles/${deputys}`).expect(403);
    await as('deputy', 'delete', `admin/battles/${deputys}`).expect(204);
  });

  it('hides players who never signed up, and shows them again', async () => {
    const { name, number } = uploadedBattle().their_team_players[0];
    const tag = { name, number };
    const search = async (): Promise<{ number: string }[]> =>
      (
        await app
          .http()
          .get('/api/v1/splashtags')
          .query({ search: `${tag.name}#${tag.number}` })
          .expect(200)
      ).body;
    const profile = () =>
      app.http().get('/api/v1/splashtags/profile').query(tag);
    expect(await search()).toHaveLength(1);
    await profile().expect(200);

    await as('boss', 'put', 'admin/hidden').send(tag).expect(204);
    await as('boss', 'put', 'admin/hidden').send(tag).expect(204);
    expect(await search()).toEqual([]);
    await profile().expect(404);
    const { body } = await as('boss', 'get', 'admin/hidden').expect(200);
    expect(body).toEqual([{ ...tag, createdAt: expect.any(String) }]);

    await as('boss', 'delete', 'admin/hidden').send(tag).expect(204);
    await as('boss', 'delete', 'admin/hidden').send(tag).expect(404);
    expect(await search()).toHaveLength(1);
    const logged = await app.db.select().from(auditLog);
    expect(JSON.stringify(logged)).not.toContain(tag.name);
  });

  it('takes reports from anyone, and keeps what was decided', async () => {
    const report = {
      reason: 'remove-me',
      page: '/players/seen?name=Me&number=1234',
      message: 'That is me, please take it down.',
    };
    await as(null, 'post', 'reports').send(report).expect(204);
    await as('writer', 'post', 'reports')
      .send({ ...report, reason: 'rules', email: 'writer@example.com' })
      .expect(204);
    await as(null, 'post', 'reports')
      .send({ ...report, message: ' ' })
      .expect(400);
    await as(null, 'post', 'reports')
      .send({ ...report, email: 'nope' })
      .expect(400);

    const list = async (open: boolean) =>
      (await as('boss', 'get', `admin/reports?open=${open}`).expect(200)).body;
    const open = await list(true);
    expect(open).toHaveLength(2);
    expect(open[0]).toMatchObject({ reason: 'rules', handle: 'writer' });
    expect(open[1]).toMatchObject({ ...report, handle: null, email: null });
    const count = async () =>
      (await as('boss', 'get', 'admin/overview')).body.openReports;
    expect(await count()).toBe(2);

    const one = await as('boss', 'get', `admin/reports/${open[1].id}`);
    expect(one.body).toEqual(open[1]);
    await as('boss', 'get', `admin/reports/${ids.boss}`).expect(404);

    const outcome = `admin/reports/${open[1].id}/outcome`;
    await as('boss', 'put', outcome).send({ outcome: '' }).expect(400);
    await as('boss', 'put', outcome).send({ outcome: 'Hidden' }).expect(204);
    expect(await count()).toBe(1);
    expect(await list(false)).toEqual([
      expect.objectContaining({
        outcome: 'Hidden',
        closedAt: expect.any(String),
      }),
    ]);
    await as('boss', 'delete', outcome).expect(204);
    expect(await list(false)).toEqual([]);
    await as('boss', 'delete', `admin/reports/${ids.boss}/outcome`).expect(404);

    // A year after it was closed, a report goes.
    await app.db
      .update(reports)
      .set({ closedAt: new Date(Date.now() - 366 * 24 * 60 * 60 * 1000) })
      .where(eq(reports.id, open[1].id));
    await as(null, 'post', 'reports').send(report).expect(204);
    expect(await list(false)).toEqual([]);
    expect(await count()).toBe(2);
    // Five in ten minutes is enough.
    await as(null, 'post', 'reports').send(report).expect(429);
  });

  it('shows everyone a message, and pauses sign-ups and uploads', async () => {
    const settings = async () =>
      (await as(null, 'get', 'site').expect(200)).body;
    expect(await settings()).toEqual({
      notice: null,
      signUpsPaused: false,
      uploadsPaused: false,
    });
    const change = (changes: object) =>
      as('boss', 'patch', 'admin/site').send(changes);
    await change({}).expect(400);
    await change({ notice: 'Back at 8', signUpsPaused: true }).expect(200);
    await change({ uploadsPaused: true }).expect(200);
    expect(await settings()).toEqual({
      notice: 'Back at 8',
      signUpsPaused: true,
      uploadsPaused: true,
    });

    const signUp = async () =>
      app
        .http()
        .post('/api/auth/sign-up')
        .set('Cookie', await app.ageCookie())
        .send({
          handle: 'late',
          email: 'late@example.com',
          password: 'correct horse battery',
        });
    const refused = await signUp();
    expect(refused.status).toBe(503);
    expect(refused.body.message).toMatch(/^New accounts are paused/);
    await app.upload(keys.writer, uploadedBattle()).expect(503);
    await as('writer', 'post', 'battles')
      .send({ replayCode: 'R123456789ABCDEF' })
      .expect(503);
    await as('writer', 'post', 'imports/statink/api')
      .send({ screenName: 'me', token: 'a'.repeat(43) })
      .expect(503);

    await change({
      notice: null,
      signUpsPaused: false,
      uploadsPaused: false,
    }).expect(200);
    expect((await signUp()).status).toBe(201);
    await uploadAs('writer');
  });

  it('announces news on the front page, newest first', async () => {
    const latest = async (): Promise<{ id: string; title: string }[]> =>
      (await as(null, 'get', 'announcements').expect(200)).body;
    const titles = async () => (await latest()).map(({ title }) => title);
    expect(await latest()).toEqual([]);

    const announce = (announcement: object) =>
      as('boss', 'post', 'admin/announcements').send(announcement);
    const message = 'You can log shifts now.\nHave fun!';
    await announce({ title: ' ', message }).expect(400);
    await announce({ title: 'No message' }).expect(400);
    for (const linkUrl of ['javascript:alert(1)', '/meta', '']) {
      await announce({ title: 'Bad link', message, linkUrl }).expect(400);
    }
    for (const title of ['One', 'Two', 'Three', 'Four']) {
      await announce({ title, message }).expect(201);
    }
    expect(await titles()).toEqual(['Four', 'Three', 'Two']);
    const all = await as('boss', 'get', 'admin/announcements').expect(200);
    expect(all.body).toHaveLength(4);

    const [newest, second] = await latest();
    expect(newest).toEqual({
      id: expect.any(String),
      title: 'Four',
      message,
      linkUrl: null,
      createdAt: expect.any(String),
    });
    // It keeps its date, and so its place.
    const changed = {
      title: 'Third',
      message: 'Fixed',
      linkUrl: 'https://example.com/news',
    };
    await as('boss', 'put', `admin/announcements/${second.id}`)
      .send(changed)
      .expect(200);
    expect((await latest())[1]).toEqual({ ...second, ...changed });

    await as('boss', 'delete', `admin/announcements/${newest.id}`).expect(204);
    expect(await titles()).toEqual(['Third', 'Two', 'One']);
    await as('boss', 'delete', `admin/announcements/${newest.id}`).expect(404);
    await as('boss', 'put', `admin/announcements/${newest.id}`)
      .send(changed)
      .expect(404);
  });

  it('writes down what admins did, for other admins', async () => {
    const { body } = await as('boss', 'get', 'admin/log?notable=true');
    const actions = body.entries.map(
      ({ action }: { action: string }) => action,
    );
    for (const action of [
      'player-signed-out',
      'profile-reset',
      'battle-removed',
      'note-removed',
      'name-hidden',
      'name-shown',
      'report-closed',
      'report-reopened',
      'site-changed',
      'announcement-added',
      'announcement-changed',
      'announcement-removed',
    ]) {
      expect(actions).toContain(action);
    }
  });
});
