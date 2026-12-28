import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { encode } from '@msgpack/msgpack';
import { eq } from 'drizzle-orm';
import { imports } from '../src/database/schema.js';
import { createTestApp, type TestApp } from './support/app.js';
import { exportedBattle, uploadedBattle } from './support/battles.js';

const example = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(`./support/statink/${name}.json`, import.meta.url),
      'utf8',
    ),
  );
const first = example('splatoon');
const second = example('splatoon-2');

describe('Splatoon and Splatoon 2 (e2e)', () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterEach(() => vi.unstubAllGlobals());
  afterAll(() => app.close());

  const get = async (cookie: string, path: string) =>
    (await app.http().get(`/api/${path}`).set('Cookie', cookie).expect(200))
      .body;
  const finished = (cookie: string, id: string) =>
    vi.waitFor(
      async () => {
        const job = await get(cookie, `v1/imports/${id}`);
        expect(job.status).toMatch(/done|failed/);
        return job;
      },
      { timeout: 10_000, interval: 25 },
    );
  const uploadSecond = (key: string, battle: object) =>
    app
      .http()
      .post('/api/v2/battle')
      .set('Authorization', `Bearer ${key}`)
      .set('Content-Type', 'application/x-msgpack')
      .send(Buffer.from(encode(battle)));
  const log = (cookie: string, battle: object) =>
    app.http().post('/api/v1/battles').set('Cookie', cookie).send(battle);

  it('imports a file, and keeps every game apart', async () => {
    const cookie = await app.signUp('veteran');
    const lines = [first, { ...first, id: 1 }, exportedBattle()]
      .map((battle) => JSON.stringify(battle) + '\n')
      .join('');
    const send = () =>
      app
        .http()
        .post('/api/v1/imports/statink/file')
        .set('Cookie', cookie)
        .set('Content-Type', 'application/octet-stream')
        .send(gzipSync(lines))
        .expect(202);
    const { body } = await send();
    expect(await finished(cookie, body.id)).toMatchObject({ imported: 3 });
    const again = await send();
    expect(await finished(cookie, again.body.id)).toMatchObject({
      imported: 0,
      skipped: 3,
    });

    expect(await get(cookie, 'v1/players/veteran')).toMatchObject({
      battles: 3,
      battlesByGame: { splatoon: 2, 'splatoon-3': 1 },
    });
    const stats = 'v1/players/veteran/stats';
    expect(await get(cookie, `${stats}/summary`)).toMatchObject({ battles: 1 });
    expect(await get(cookie, `${stats}/summary?game=splatoon`)).toMatchObject({
      battles: 2,
      wins: 2,
      avgAssist: null,
    });
    const weapons = await get(
      cookie,
      `${stats}/breakdown?by=weapon&game=splatoon`,
    );
    expect(weapons).toMatchObject([{ name: 'Tentatek Splattershot' }]);

    const list = 'v1/players/veteran/battles';
    expect((await get(cookie, list)).battles).toHaveLength(3);
    const { battles } = await get(
      cookie,
      `${list}?game=splatoon&stage=Piranha%20Pit&rule=Splat%20Zones`,
    );
    expect(battles).toHaveLength(2);
    expect(battles[0]).toMatchObject({
      game: 'splatoon',
      lobby: { name: 'Ranked Battle' },
      stage: { name: 'Piranha Pit' },
    });
    const battle = await get(cookie, `v1/battles/${battles[0].id}`);
    // The first game's special, not the one it has in Splatoon 3.
    expect(battle.weapon.special).toBe('Inkzooka');
    expect(battle.players).toHaveLength(8);
  });

  it('takes battles from splatnet2statink', async () => {
    const cookie = await app.signUp('uploader2');
    const key = await app.apiKey(cookie);
    const battle = {
      uuid: 'adbeb6a9-c314-58f6-9396-293a06fb2d5b',
      splatnet_number: 41,
      lobby: 'standard',
      mode: 'gachi',
      rule: 'asari',
      stage: '#4',
      weapon: '#40',
      result: 'win',
      knock_out: 'yes',
      kill: 7,
      kill_or_assist: 9,
      death: 3,
      rank: 'x',
      x_power: 2105.3,
      start_at: Date.UTC(2026, 11, 1) / 1000,
      players: [{ team: 'my', is_me: 'yes', weapon: '#40', kill: 7 }],
      gears: {
        headgear: {
          gear: '#7008',
          primary_ability: 'main_power_up',
          secondary_abilities: ['haunt', '', ''],
        },
      },
    };
    const known = () =>
      app
        .http()
        .get('/api/v2/user-battle?only=splatnet_number&count=100')
        .set('Authorization', `Bearer ${key}`)
        .expect(200);

    // What `splatnet2statink -t` sends.
    await uploadSecond(key, { ...battle, test: 'dry_run' }).expect(200);
    expect((await known()).body).toEqual([]);

    const { headers } = await uploadSecond(key, battle).expect(201);
    const repeated = await uploadSecond(key, battle).expect(201);
    expect(repeated.headers.location).toBe(headers.location);
    expect((await known()).body).toEqual([41]);

    const saved = await get('', `v1/battles/${headers['x-battle-id']}`);
    expect(saved).toMatchObject({
      game: 'splatoon-2',
      stage: { key: 'ama', name: 'Inkblot Art Academy' },
      weapon: { name: 'Splattershot', special: 'Splashdown' },
      assist: 2,
      xPowerBefore: expect.closeTo(2105.3, 1),
    });

    expect(saved.players[0].gears.headgear).toEqual({
      primary: 'main_power_up',
      secondary: ['haunt', null, null],
    });

    // s3s only asks about, and only gets, Splatoon 3's.
    await app.upload(key, uploadedBattle()).expect(201);
    const ids = await app
      .http()
      .get('/api/v3/s3s/uuid-list')
      .set('Authorization', `Bearer ${key}`)
      .expect(200);
    expect(ids.body).toHaveLength(1);

    await uploadSecond('x'.repeat(43), battle).expect(401);
  });

  it('imports Splatoon 2 with just a token, then only what is new', async () => {
    const cookie = await app.signUp('second');
    const all = Array.from({ length: 120 }, (_, index) => ({
      ...second,
      id: 1000 - index,
      splatnet_number: 500 - index,
    }));
    const requests: string[] = [];
    let battles = all;
    vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
      const url = new URL(input);
      expect(url.origin + url.pathname).toBe(
        'https://stat.ink/api/v2/user-battle',
      );
      expect(new Headers(init.headers).get('Authorization')).toBe(
        `Bearer ${'x'.repeat(43)}`,
      );
      requests.push(url.search);
      const before = Number(url.searchParams.get('older_than') ?? Infinity);
      return Response.json(
        battles.filter(({ id }) => id < before).slice(0, 50),
      );
    });
    const start = () =>
      app
        .http()
        .post('/api/v1/imports/statink/api')
        .set('Cookie', cookie)
        .send({ game: 'splatoon-2', token: 'x'.repeat(43) })
        .expect(202);

    const { body } = await start();
    expect(await finished(cookie, body.id)).toMatchObject({
      status: 'done',
      imported: 120,
    });
    expect(requests).toEqual([
      '?count=50',
      '?count=50&older_than=951',
      '?count=50&older_than=901',
    ]);

    requests.length = 0;
    battles = [{ ...second, id: 1001, splatnet_number: 501 }, ...all];
    const again = await start();
    expect(await finished(cookie, again.body.id)).toMatchObject({
      status: 'done',
      imported: 1,
    });
    expect(requests).toHaveLength(2); // one page with news, one without

    // As if both had been cut off, with older battles still to come.
    await app.db
      .update(imports)
      .set({ status: 'failed' })
      .where(eq(imports.game, 'splatoon-2'));
    requests.length = 0;
    battles = [
      ...all,
      ...Array.from({ length: 10 }, (_, index) => ({
        ...second,
        id: 500 - index,
        splatnet_number: 100 - index,
      })),
    ];
    const resumed = await start();
    expect(await finished(cookie, resumed.body.id)).toMatchObject({
      status: 'done',
      imported: 10,
    });
    expect(requests).toEqual(['?count=50', '?count=50&older_than=881']);
  });

  it('logs and corrects a battle with the names of its game', async () => {
    const cookie = await app.signUp('byhand');
    const battle = {
      game: 'splatoon',
      result: 'win',
      rule: 'Turf War',
      stage: 'Saltspray Rig',
      weapon: 'Splattershot',
    };
    const { body } = await log(cookie, battle).expect(201);
    expect(body).toMatchObject({
      game: 'splatoon',
      stage: { key: 'shionome' },
    });
    // Splatoon 3 doesn't have that stage, nor the first game Clam Blitz.
    await log(cookie, { ...battle, game: undefined }).expect(400);
    await log(cookie, { ...battle, rule: 'Clam Blitz' }).expect(400);
    await log(cookie, {
      ...battle,
      replayCode: 'RABC-DEFG-HJKL-MNPQ',
    }).expect(400);

    const change = (stage: string) =>
      app
        .http()
        .patch(`/api/v1/battles/${body.id}`)
        .set('Cookie', cookie)
        .send({ stage });
    const changed = await change('Port Mackerel').expect(200);
    expect(changed.body.stage.key).toBe('hokke');
    await change('Scorch Gorge').expect(400);
  });

  it('counts the weapons of each game by themselves', async () => {
    const names = async (query: string) =>
      (await get('', `v1/meta/weapons?days=365${query}`)).map(
        ({ name }: { name: string }) => name,
      );
    expect(await names('&game=splatoon-2')).toContain('Splattershot Pro');
    expect(await names('&game=splatoon')).toContain('Slosher');
    expect(await names('')).not.toContain('Slosher');

    const catalog = await get('', 'v1/catalog?game=splatoon');
    expect(catalog.stages).toHaveLength(16);
    expect((await get('', 'v1/catalog')).rules).toHaveLength(6);
    await app.http().get('/api/v1/catalog?game=splatoon-9').expect(400);
  });
});
