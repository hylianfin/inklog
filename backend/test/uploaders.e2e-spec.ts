import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { encode } from '@msgpack/msgpack';
import { eq } from 'drizzle-orm';
import { users } from '../src/database/schema.js';
import { createTestApp, type TestApp } from './support/app.js';

const sample = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(`./support/statink/${name}.json`, import.meta.url),
      'utf8',
    ),
  );

/** stat.ink's sample, with the ids of the game that s3s really sends. */
const s3sBattle = (changes: object = {}) => ({
  ...sample('battle'),
  uuid: randomUUID(),
  stage: 1,
  splatnet_json: JSON.stringify({ id: 'x'.repeat(50_000) }),
  ...changes,
});
const s3sShift = (changes: object = {}) => ({
  ...sample('shift'),
  uuid: randomUUID(),
  stage: 1,
  king_salmonid: 23,
  title_before: 5,
  title_after: 5,
  splatnet_json: JSON.stringify({ id: 'x'.repeat(50_000) }),
  ...changes,
});

describe('Uploaders (e2e)', () => {
  let app: TestApp;
  let cookie: string;
  let key: string;
  let other: string;
  beforeAll(async () => {
    app = await createTestApp();
    cookie = await app.signUp('worker');
    key = await app.apiKey(cookie);
    other = await app.signUp('other');
  });
  afterAll(() => app.close());

  const send = (path: string, body: object, as = key) =>
    app
      .http()
      .post(`/api/v3/${path}`)
      .set('Authorization', `Bearer ${as}`)
      .set('Content-Type', 'application/x-msgpack')
      .send(Buffer.from(encode(body)));
  const ask = (path: string) =>
    app.http().get(`/api/v3/${path}`).set('Authorization', `Bearer ${key}`);
  const shifts = (query = '', as?: string) => {
    const request = app.http().get(`/api/v1/players/worker/shifts${query}`);
    return as ? request.set('Cookie', as) : request;
  };

  it("takes stat.ink's sample battle, with names or ids", async () => {
    await send('battle', sample('battle')).expect(201);
    const { body } = await send('battle', s3sBattle()).expect(201);
    const battle = await app.http().get(`/api/v1/battles/${body.id}`);
    expect(battle.body).toMatchObject({
      stage: { key: 'yunohana', name: 'Scorch Gorge' },
      weapon: { key: 'sshooter' },
      kill: 6,
    });
  });

  it('adds the names of gear and events to a battle it has without', async () => {
    const battle = s3sBattle({ lobby: 'event', uuid: randomUUID() });
    const { body } = await send('battle', battle).expect(201);
    const show = async () =>
      (await app.http().get(`/api/v1/battles/${body.id}`).expect(200)).body;
    const before = await show();
    expect(before.players[0].gears.headgear.name).toBeUndefined();

    const named = structuredClone(battle) as any;
    named.event_name = 'Monthly Challenge';
    named.kill = 50;
    named.their_team_players.reverse();
    for (const player of [
      ...named.our_team_players,
      ...named.their_team_players,
    ]) {
      player.gears.headgear.name = `Hat of ${player.name}`;
      player.gears.headgear.primary_ability = 'haunt';
      player.kill = 50;
    }
    await send('battle', named).expect(201);
    const after = await show();
    expect(after.details.eventName).toBe('Monthly Challenge');
    expect(after.players).toHaveLength(8);
    const sent = [...battle.our_team_players, ...battle.their_team_players];
    after.players.forEach((player: any, index: number) => {
      const { name, ...rest } = player.gears.headgear;
      expect(name).toBe(`Hat of ${sent[index].name}`);
      // Everything else is still what was sent first.
      expect(rest).toEqual(before.players[index].gears.headgear);
      expect(player.kill).toBe(before.players[index].kill);
    });
    expect(after.kill).toBe(before.kill);
  });

  it('saves a shift once, and answers like stat.ink does', async () => {
    const shift = s3sShift();
    const first = await send('salmon', shift).expect(201);
    expect(first.headers.location).toBe(
      `http://localhost:3000/salmon-run/${first.body.id}`,
    );
    expect(first.body.created_at.time).toBeCloseTo(Date.now() / 1000, -1);
    const again = await send('salmon', shift).expect(201);
    expect(again.body).toEqual(first.body);
    const { body } = await ask('salmon/uuid-list').expect(200);
    expect(body).toEqual([shift.uuid]);

    const list = await shifts().expect(200);
    expect(list.body.totals).toEqual({ total: 1, cleared: 1, goldenEggs: 32 });
    expect(list.body.shifts[0]).toMatchObject({
      stage: { key: 'dam', name: 'Spawning Grounds' },
      dangerRate: 200,
      clearWaves: 3,
      cleared: true,
      king: { key: 'yokozuna', name: 'Cohozuna' },
      kingDefeated: true,
      title: { name: 'Profreshional +1' },
      goldenEggs: 32,
      rescues: 3,
      rescued: 1,
      teamGoldenEggs: 120,
    });
    // Nothing about who else was there.
    expect(JSON.stringify(list.body)).not.toContain('Bravo');
  });

  it('shows one shift, with names only for whoever uploaded it', async () => {
    const { body: saved } = await send(
      'salmon',
      s3sShift({ private_note: 'Bring a charger', start_at: 1796030000 }),
    ).expect(201);
    const show = async (as?: string) => {
      const asked = app.http().get(`/api/v1/shifts/${saved.id}`);
      return (await (as ? asked.set('Cookie', as) : asked).expect(200)).body;
    };

    const own = await show(cookie);
    expect(own).toMatchObject({
      player: { handle: 'worker' },
      stage: { name: 'Spawning Grounds' },
      jobPoints: 600,
      scales: { gold: 0, silver: 1, bronze: 2 },
      titleBefore: { name: 'Profreshional +1' },
      titleExpBefore: 400,
      privateNote: 'Bring a charger',
    });
    expect(own.eggs).toEqual([
      { quota: 21, delivered: 33 },
      { quota: 23, delivered: 40 },
      { quota: 25, delivered: 47 },
    ]);
    // The fourth is the king's.
    expect(own.waves).toHaveLength(4);
    expect(own.waves[1]).toEqual({
      tide: 'high',
      event: { key: 'rush', name: 'Rush' },
      quota: 23,
      delivered: 40,
      appearances: 60,
      dangerRate: null,
      specials: [{ key: 'jetpack', name: 'Inkjet', uses: 1 }],
    });
    expect(own.bosses[0]).toEqual({
      key: 'bakudan',
      name: 'Steelhead',
      appearances: 5,
      defeated: 5,
      defeatedByPlayer: 2,
    });
    expect(own.players[1]).toMatchObject({
      isMe: false,
      name: 'Bravo',
      special: { name: 'Inkjet' },
      goldenEggs: 30,
    });
    expect(own.players[0].weapons[0]).toEqual({
      key: 'sshooter',
      name: 'Splattershot',
    });

    for (const seen of [await show(), await show(other)]) {
      expect(seen.players[0].name).toBe('Alpha');
      expect(seen.players[1]).toMatchObject({ name: null, goldenEggs: 30 });
      expect(JSON.stringify(seen)).not.toMatch(/Bravo|1002|Bring a/);
    }
    await app
      .http()
      .delete(`/api/v1/shifts/${saved.id}`)
      .set('Cookie', cookie)
      .expect(204);
    await app.http().get(`/api/v1/shifts/${saved.id}`).expect(404);
  });

  it('knows a Big Run stage, a lost shift and a lost connection', async () => {
    await send(
      'salmon',
      s3sShift({
        big_run: 'yes',
        stage: 106,
        clear_waves: 1,
        start_at: 1796050000,
      }),
    ).expect(201);
    await send(
      'salmon',
      s3sShift({ clear_waves: null, waves: [], start_at: 1796060000 }),
    ).expect(201);
    // Eggstra Work has five waves, so three aren't all of them.
    await send(
      'salmon',
      s3sShift({ eggstra_work: 'yes', stage: 9, start_at: 1796070000 }),
    ).expect(201);

    const { body } = await shifts('?result=fail').expect(200);
    expect(body.totals).toMatchObject({ total: 3, cleared: 0 });
    expect(
      body.shifts.map(
        (shift: { stage: { name: string }; clearWaves: number }) => [
          shift.stage.name,
          shift.clearWaves,
        ],
      ),
    ).toEqual([
      ['Bonerattle Arena', 3],
      ['Spawning Grounds', null],
      ['Eeltail Alley', 1],
    ]);
    const page = await shifts('?limit=3').expect(200);
    const rest = await shifts(`?limit=3&cursor=${page.body.nextCursor}`);
    expect(rest.body.shifts).toHaveLength(1);
    expect(rest.body.totals.total).toBe(4);
    expect((await shifts('?stage=gonzui')).body.totals.total).toBe(1);
  });

  it('checks a test run without saving it, and refuses nonsense', async () => {
    const before = (await shifts()).body.totals.total;
    await send('salmon', s3sShift({ test: 'yes' })).expect(200);
    const bad = await send('salmon', s3sShift({ danger_rate: 999 }));
    expect(bad.status).toBe(400);
    expect(bad.body.message).toEqual([expect.stringMatching(/^danger_rate: /)]);
    // Neither passes for the other.
    await send('salmon', s3sBattle()).expect(400);
    await send('battle', s3sShift()).expect(400);
    await send('salmon', s3sShift(), 'x'.repeat(43)).expect(401);
    await app.http().get('/api/v3/salmon/uuid-list').expect(401);
    expect((await shifts()).body.totals.total).toBe(before);
  });

  it('hides the shifts of a private profile, and only their owner deletes', async () => {
    const [shift] = (await shifts()).body.shifts;
    const remove = (as: string) =>
      app.http().delete(`/api/v1/shifts/${shift.id}`).set('Cookie', as);
    await remove(other).expect(404);
    await remove(cookie).expect(204);
    await app
      .http()
      .patch('/api/v1/players/me')
      .set('Cookie', cookie)
      .send({ isPublic: false })
      .expect(200);
    await shifts().expect(403);
    await shifts('', other).expect(403);
    const [mine] = (await shifts('', cookie).expect(200)).body.shifts;
    const open = (as: string) =>
      app.http().get(`/api/v1/shifts/${mine.id}`).set('Cookie', as);
    await open(other).expect(404);
    await open(cookie).expect(200);
  });

  it('tells an app whether its key works, and whose it is', async () => {
    const { body } = await ask('key').expect(200);
    expect(body).toEqual({
      valid: true,
      player: { handle: 'worker', displayName: expect.any(String) },
    });
    const check = () => app.http().get('/api/v3/key');
    await check().expect(401);
    // Being logged in isn't having a key.
    await check().set('Cookie', cookie).expect(401);
    for (const wrong of ['nonsense', 'x'.repeat(43), key.slice(0, -1)]) {
      await check().set('Authorization', `Bearer ${wrong}`).expect(401);
    }

    // It stops working the moment its owner is suspended.
    const last = await app.apiKey(other);
    const withLast = () => check().set('Authorization', `Bearer ${last}`);
    await withLast().expect(200);
    await app.db
      .update(users)
      .set({ suspendedAt: new Date() })
      .where(eq(users.handle, 'other'));
    await withLast().expect(401);
  });

  it('has the lists s3si.ts looks names up in', async () => {
    const stages = await ask('stage').expect(200);
    expect(
      stages.body.find((s: { aliases: string[] }) => s.aliases.includes('1')),
    ).toMatchObject({ key: 'yunohana', name: { en_US: 'Scorch Gorge' } });
    for (const path of ['weapon?full=1', 'salmon/weapon?full=1']) {
      const { body } = await ask(path).expect(200);
      expect(
        body.find((w: { key: string }) => w.key === 'sshooter').name,
      ).toMatchObject({ en_US: 'Splattershot', ja_JP: 'スプラシューター' });
    }
  });
});
