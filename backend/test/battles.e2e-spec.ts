import { createTestApp, type TestApp } from './support/app.js';
import { uploadedBattle } from './support/battles.js';

describe('Battles (e2e)', () => {
  let app: TestApp;
  let cookie: string;
  let key: string;
  beforeAll(async () => {
    app = await createTestApp();
    cookie = await app.signUp('uploader');
    key = await app.apiKey(cookie);
  });
  afterAll(() => app.close());

  const get = (path: string, as?: string) => {
    const request = app.http().get(`/api/v1/${path}`);
    return as ? request.set('Cookie', as) : request;
  };

  it('answers an uploader like stat.ink does, and saves a battle once', async () => {
    const battle = uploadedBattle();
    const first = await app.upload(key, battle).expect(201);
    expect(first.headers.location).toBe(
      `http://localhost:3000/battle/${first.body.id}`,
    );
    expect(first.body.created_at.time).toBeCloseTo(Date.now() / 1000, -1);

    const again = await app.upload(key, battle).expect(201);
    expect(again.body).toEqual(first.body);

    const uuids = await app
      .http()
      .get('/api/v3/s3s/uuid-list?lobby=adaptive')
      .set('Authorization', `Bearer ${key}`)
      .expect(200);
    expect(uuids.body).toEqual([battle.uuid]);
  });

  it("checks a test run without saving it, and explains what's wrong", async () => {
    const battle = uploadedBattle({ test: 'yes' });
    await app.upload(key, battle).expect(200);
    const list = await get('players/uploader/battles').expect(200);
    expect(list.body.battles).not.toContainEqual(
      expect.objectContaining({ uuid: battle.uuid }),
    );
    const bad = await app
      .upload(key, uploadedBattle({ kill: 'many' }))
      .expect(400);
    expect(bad.body.message).toEqual([expect.stringMatching(/^kill: /)]);
  });

  it('hides from others what is only for the owner', async () => {
    const { body } = await app
      .upload(
        key,
        uploadedBattle({
          private_note: 'tilted',
          inklog: {
            mood: 2,
            tags: ['Scrim'],
            replay_code: 'rabcd12345678xyz'.toUpperCase().slice(0, 16),
          },
        }),
      )
      .expect(201);
    const mine = await get(`battles/${body.id}`, cookie).expect(200);
    expect(mine.body).toMatchObject({
      mood: 2,
      privateNote: 'tilted',
      tags: ['scrim'],
      replayCode: 'RABC-D123-4567-8XYZ',
      weapon: { key: '52gal', name: '.52 Gal' },
    });
    expect(mine.body.players.map((p: any) => p.name)).toEqual([
      'Me',
      'Friend',
      'Rival',
    ]);

    const theirs = await get(`battles/${body.id}`).expect(200);
    expect(theirs.body).not.toHaveProperty('mood');
    expect(theirs.body).not.toHaveProperty('privateNote');
    expect(theirs.body.players.map((p: any) => p.name)).toEqual([
      'Me',
      null,
      null,
    ]);
    expect(theirs.body.players.map((p: any) => p.number)).toEqual([
      '1234',
      null,
      null,
    ]);
  });

  it('lets only the owner change or delete a battle', async () => {
    const other = await app.signUp('stranger');
    const { body } = await app.upload(key, uploadedBattle()).expect(201);
    const path = `/api/v1/battles/${body.id}`;
    await app
      .http()
      .patch(path)
      .set('Cookie', other)
      .send({ note: 'hacked' })
      .expect(404);
    const changed = await app
      .http()
      .patch(path)
      .set('Cookie', cookie)
      .send({ mood: 5, tags: ['league'] })
      .expect(200);
    expect(changed.body).toMatchObject({
      note: null,
      mood: 5,
      tags: ['league'],
    });
    await app.http().delete(path).set('Cookie', other).expect(404);
    await app.http().delete(path).set('Cookie', cookie).expect(204);
    await get(`battles/${body.id}`, cookie).expect(404);
  });

  it('logs a battle by hand, with names from the pickers', async () => {
    const log = (battle: object) =>
      app.http().post('/api/v1/battles').set('Cookie', cookie).send(battle);
    const battle = {
      uuid: '6f1c2a34-1d0b-4c55-9a51-0d2f4a7b9c10',
      result: 'win',
      rule: 'Tower Control',
      stage: 'Museum d’Alfonsino',
      weapon: '.52 Gal',
      kill: 9,
      replayCode: 'r123456789abcdef',
    };
    const { body } = await log(battle).expect(201);
    expect(body).toMatchObject({
      source: 'manual',
      rule: { key: 'yagura' },
      stage: { name: "Museum d'Alfonsino" },
      weapon: { key: '52gal' },
      replayCode: 'R123-4567-89AB-CDEF',
      kill: 9,
      death: null,
    });
    const again = await log(battle).expect(201);
    expect(again.body.id).toBe(body.id);
    const wrong = await log({ ...battle, weapon: 'Spoon' }).expect(400);
    expect(wrong.body.message).toEqual([
      'weapon: InkLog doesn\'t know "Spoon"',
    ]);
  });

  it('logs just a replay code, to be completed later', async () => {
    const send = (method: 'post' | 'patch', path: string, body: object) =>
      app
        .http()
        [method](`/api/v1/battles${path}`)
        .set('Cookie', cookie)
        .send(body);
    const { body } = await send('post', '', {
      replayCode: 'RAAABBBBCCCCDDDD',
    }).expect(201);
    expect(body).toMatchObject({
      replayCode: 'RAAA-BBBB-CCCC-DDDD',
      result: null,
      rule: null,
      stage: null,
      weapon: null,
    });
    const later = await send('patch', `/${body.id}`, {
      result: 'win',
      stage: 'Scorch Gorge',
    }).expect(200);
    expect(later.body).toMatchObject({
      result: 'win',
      stage: { key: 'yunohana' },
      rule: null,
    });

    // Without a code it has to say what happened.
    const empty = await send('post', '', { kill: 3 }).expect(400);
    expect(empty.body.message).toHaveLength(4);

    // What the game recorded stays as it was. A replay code can be added.
    const { body: uploaded } = await app
      .upload(key, uploadedBattle({ result: 'lose' }))
      .expect(201);
    await send('patch', `/${uploaded.id}`, { result: 'win' }).expect(400);
    const added = await send('patch', `/${uploaded.id}`, {
      replayCode: 'RAAABBBBCCCCDDDD',
    }).expect(200);
    expect(added.body).toMatchObject({
      result: 'lose',
      replayCode: 'RAAA-BBBB-CCCC-DDDD',
    });
  });

  it('filters by result, and by several modes or lobbies at once', async () => {
    const picky = await app.signUp('picky');
    const pickyKey = await app.apiKey(picky);
    for (const battle of [
      { rule: 'area', lobby: 'bankara_open', result: 'win' },
      { rule: 'hoko', lobby: 'xmatch', result: 'lose' },
      { rule: 'nawabari', lobby: '', result: 'lose' },
    ]) {
      await app.upload(pickyKey, uploadedBattle(battle)).expect(201);
    }
    const modes = async (query: string) =>
      (await get(`players/picky/battles?${query}`).expect(200)).body.battles
        .map((battle: any) => battle.rule.key)
        .sort();
    expect(await modes('result=lose')).toEqual(['hoko', 'nawabari']);
    expect(await modes('rule=Splat Zones,Rainmaker')).toEqual(['area', 'hoko']);
    expect(await modes('lobby=xmatch')).toEqual(['hoko']);
    expect(await modes('lobby=bankara_open,none')).toEqual([
      'area',
      'nawabari',
    ]);
    const { body } = await get('players/picky/stats/summary?result=lose');
    expect(body).toMatchObject({ battles: 2, losses: 2 });
  });

  it('pages through battles without repeating or missing one', async () => {
    const pager = await app.signUp('pager');
    const pagerKey = await app.apiKey(pager);
    const base = Date.UTC(2026, 10, 1) / 1000;
    // Pairs share a time, so that the order needs more than the time.
    for (let i = 0; i < 7; i++) {
      await app
        .upload(
          pagerKey,
          uploadedBattle({ start_at: base + Math.floor(i / 2) * 60 }),
        )
        .expect(201);
    }
    const seen: string[] = [];
    let cursor = '';
    do {
      const { body } = await get(
        `players/pager/battles?limit=3${cursor && `&cursor=${cursor}`}`,
      ).expect(200);
      seen.push(...body.battles.map((battle: any) => battle.id));
      cursor = body.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(7);
    expect(new Set(seen).size).toBe(7);
  });

  it("shows everyone's latest battles, except those of private profiles", async () => {
    const shy = await app.signUp('shy');
    const { body } = await app
      .upload(await app.apiKey(shy), uploadedBattle({ lobby: 'event' }))
      .expect(201);
    const latest = async () =>
      (await get('battles?lobby=event').expect(200)).body.battles;
    expect(await latest()).toEqual([
      expect.objectContaining({
        id: body.id,
        player: expect.objectContaining({ handle: 'shy' }),
      }),
    ]);
    await app
      .http()
      .patch('/api/v1/players/me')
      .set('Cookie', shy)
      .send({ isPublic: false })
      .expect(200);
    expect(await latest()).toEqual([]);
  });

  it('lists each battle with how the teams did, and no more of its details', async () => {
    const turf = await app.signUp('turf');
    await app
      .upload(
        await app.apiKey(turf),
        uploadedBattle({
          lobby: 'regular',
          rule: 'nawabari',
          our_team_percent: 57.3,
          their_team_percent: 35.7,
          our_team_color: '6e04b6ff',
          their_team_color: 'cd510aff',
          rank_before: 'a-',
        }),
      )
      .expect(201);
    const { body } = await get('players/turf/battles').expect(200);
    expect(body.battles[0].details).toEqual({
      ourTeamPercent: 57.3,
      theirTeamPercent: 35.7,
      ourTeamColor: '6e04b6ff',
      theirTeamColor: 'cd510aff',
    });
  });

  it('closes a private profile to strangers', async () => {
    const hidden = await app.signUp('hidden');
    const { body } = await app
      .upload(await app.apiKey(hidden), uploadedBattle())
      .expect(201);
    await get('players/hidden/battles').expect(200);
    await app
      .http()
      .patch('/api/v1/players/me')
      .set('Cookie', hidden)
      .send({ isPublic: false })
      .expect(200);
    for (const path of [
      'players/hidden',
      'players/hidden/battles',
      'players/hidden/stats/summary',
    ]) {
      await get(path, cookie).expect(403);
      await get(path, hidden).expect(200);
    }
    await get(`battles/${body.id}`, cookie).expect(404);
  });
});
