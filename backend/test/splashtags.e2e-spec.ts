import { randomUUID } from 'node:crypto';
import { createTestApp, type TestApp } from './support/app.js';
import { uploadedBattle } from './support/battles.js';

const me = (name: string, number: string) => ({
  me: 'yes',
  name,
  number,
  weapon: '52gal',
});
const kelp = {
  me: 'no',
  name: 'Kelp',
  number: '4242',
  splashtag_title: 'Fresh Squid',
  weapon: 'wakaba',
  kill: 9,
  assist: 1,
  death: 3,
  special: 2,
  inked: 1000,
};

describe('Players seen in battles (e2e)', () => {
  let app: TestApp;
  const cookies: Record<string, string> = {};

  beforeAll(async () => {
    app = await createTestApp();
    const keys: Record<string, string> = {};
    for (const handle of ['marina', 'pearl', 'hidden']) {
      cookies[handle] = await app.signUp(handle);
      keys[handle] = await app.apiKey(cookies[handle]);
    }
    const upload = (handle: string, battle: Record<string, unknown>) =>
      app.upload(keys[handle], uploadedBattle(battle)).expect(201);

    // Marina wins against Kelp. Pearl was there too, on Kelp's team.
    const shared = randomUUID();
    await upload('marina', {
      uuid: shared,
      result: 'win',
      knockout: 'no',
      our_team_count: 88,
      their_team_count: 64,
      our_team_color: 'a0c937ff',
      their_team_color: 'ba30b0ff',
      our_team_players: [me('DJ_Hyper', '1111')],
      their_team_players: [kelp, { ...me('MC.Princess', '2222'), me: 'no' }],
    });
    await upload('pearl', {
      uuid: shared,
      result: 'lose',
      our_team_players: [me('MC.Princess', '2222'), kelp],
      their_team_players: [{ ...me('DJ_Hyper', '1111'), me: 'no' }],
    });
    // Kelp wins twice: against Marina, then with her.
    await upload('marina', {
      result: 'lose',
      rule: 'yagura',
      our_team_players: [me('DJ_Hyper', '1111')],
      their_team_players: [{ ...kelp, kill: 5, death: 5 }],
    });
    await upload('marina', {
      result: 'win',
      our_team_players: [
        me('DJ_Hyper', '1111'),
        { ...kelp, weapon: 'splatcharger', kill: 4, death: 2 },
      ],
      their_team_players: [{ ...kelp, number: '7777' }],
    });
    for (let i = 0; i < 2; i++) {
      await upload('marina', {
        our_team_players: [me('DJ_Hyper', '1111')],
        their_team_players: [
          { ...kelp, name: '[P] Tide', number: '6001' },
          { ...kelp, name: 'Nori[P]', number: '6002' },
          ...(i ? [] : [{ ...kelp, name: '[p]', number: '6003' }]),
        ],
      });
    }
    // Three teams: only the uploader's result is known.
    for (const result of ['win', 'lose']) {
      await upload('marina', {
        rule: 'tricolor',
        result,
        our_team_percent: 41.5,
        their_team_percent: 30.2,
        third_team_percent: 20.1,
        our_team_players: [me('DJ_Hyper', '1111')],
        their_team_players: [{ ...kelp, name: 'Trio', number: '8888' }],
        third_team_players: [{ ...kelp, name: 'Trio', number: '9999' }],
      });
    }
    // Neither of these counts.
    await upload('marina', {
      lobby: 'private',
      our_team_players: [me('DJ_Hyper', '1111'), kelp],
      their_team_players: [{ ...kelp, name: 'Kelpless' }],
    });
    await upload('hidden', {
      our_team_players: [me('Shy', '3333')],
      their_team_players: [kelp],
    });
    // Seen in Marina's public battle, but on InkLog with a private profile.
    await upload('marina', {
      our_team_players: [me('DJ_Hyper', '1111')],
      their_team_players: [{ ...me('Shy', '3333'), me: 'no' }],
    });
    await app
      .http()
      .patch('/api/v1/players/me')
      .set('Cookie', cookies.hidden)
      .send({ isPublic: false })
      .expect(200);
  });
  afterAll(() => app.close());

  const find = async (search: string) =>
    (await app.http().get('/api/v1/splashtags').query({ search }).expect(200))
      .body;
  const tags = async (search: string) =>
    (await find(search)).map((tag: any) => `${tag.name}#${tag.number}`);
  const profile = (name: string, number: string) =>
    app.http().get('/api/v1/splashtags/profile').query({ name, number });

  it('finds players who never signed up, by a part of their name', async () => {
    expect(await find('kel')).toEqual([
      {
        name: 'Kelp',
        number: '4242',
        title: 'Fresh Squid',
        battles: 3,
        lastSeenAt: '2026-12-01T12:00:00Z',
        handle: null,
      },
      expect.objectContaining({ number: '7777', battles: 1 }),
    ]);
    expect(await tags('KELP#7777')).toEqual(['Kelp#7777']);
    // A part from the middle, and one that several players share.
    expect(await tags('ELP')).toEqual(['Kelp#4242', 'Kelp#7777']);
    // While the number is still being typed.
    expect(await tags('kelp#')).toEqual(['Kelp#4242', 'Kelp#7777']);
  });

  it('finds everyone with a team tag, wherever they put it', async () => {
    expect((await tags('[p]')).sort()).toEqual([
      'Nori[P]#6002',
      '[P] Tide#6001',
      '[p]#6003',
    ]);
    // The one called exactly that is first, before those seen more often.
    expect((await tags('[P]'))[0]).toBe('[p]#6003');
  });

  it('takes what is typed literally, and lists nobody without a name', async () => {
    expect(await tags('%')).toEqual([]);
    expect(await tags('k_lp')).toEqual([]);
    expect(await tags('dj_')).toEqual(['DJ_Hyper#1111']);
    expect(await tags('')).toEqual([]);
    expect(await tags('#4242')).toEqual([]);
    await app.http().get('/api/v1/splashtags').expect(400);
  });

  it('adds up their battles from their side, each one once', async () => {
    const { body } = await profile('Kelp', '4242').expect(200);
    expect(body).toMatchObject({
      name: 'Kelp',
      number: '4242',
      title: 'Fresh Squid',
      handle: null,
      total: {
        battles: 3,
        wins: 2,
        losses: 1,
        winRate: 66.7,
        killRatio: 1.8,
        avgKill: 6,
        avgInked: 1000,
      },
    });
    expect(
      body.weapons.map((weapon: any) => [weapon.name, weapon.battles]),
    ).toEqual([
      ['Splattershot Jr.', 2],
      ['Splat Charger', 1],
    ]);
    expect(body.modes.map((mode: any) => [mode.name, mode.winRate])).toEqual([
      ['Splat Zones', 50],
      ['Tower Control', 100],
    ]);
    expect(body.latest.map((battle: any) => battle.result).sort()).toEqual([
      'lose',
      'win',
      'win',
    ]);
    // Each one opens, also for visitors.
    for (const { id } of body.latest) {
      await app.http().get(`/api/v1/battles/${id}`).expect(200);
    }
    // Marina's team reached 88 against Kelp's.
    const scores = body.latest.map((battle: any) => battle.details);
    expect(scores).toContainEqual({
      ourTeamCount: 64,
      theirTeamCount: 88,
      ourTeamColor: 'ba30b0ff',
      theirTeamColor: 'a0c937ff',
    });
    expect(body.latest[0]).not.toHaveProperty('team');
  });

  it('leaves results of the other teams open in a battle of three', async () => {
    for (const number of ['8888', '9999']) {
      const { body } = await profile('Trio', number).expect(200);
      expect(body.latest[0].details).toEqual(
        number === '8888'
          ? {
              ourTeamPercent: 30.2,
              theirTeamPercent: 41.5,
              thirdTeamPercent: 20.1,
            }
          : {
              ourTeamPercent: 20.1,
              theirTeamPercent: 30.2,
              thirdTeamPercent: 41.5,
            },
      );
      expect(body.total).toMatchObject({
        battles: 2,
        wins: 0,
        losses: 0,
        winRate: null,
        avgKill: 9,
      });
    }
  });

  it('points to the profile of players who are on InkLog', async () => {
    expect(await find('mc.')).toEqual([
      expect.objectContaining({ name: 'MC.Princess', handle: 'pearl' }),
    ]);
    const { body } = await profile('MC.Princess', '2222').expect(200);
    expect(body.handle).toBe('pearl');
  });

  it('shows who in a battle is on InkLog, unless they are private', async () => {
    const battlesOf = async (cookie: string[]) => {
      const get = (path: string) =>
        app.http().get(`/api/v1/${path}`).set('Cookie', cookie).expect(200);
      const { body } = await get('players/marina/battles');
      return Promise.all(
        body.battles.map(
          async ({ id }: any) => (await get(`battles/${id}`)).body,
        ),
      );
    };
    const players = (battles: any[]) => battles.flatMap((b) => b.players);

    const mine = players(await battlesOf([cookies.marina]));
    const handles = (name: string) => [
      ...new Set(
        mine
          .filter((player) => player.name === name)
          .map((player) => player.account?.handle ?? null),
      ),
    ];
    expect(handles('DJ_Hyper')).toEqual(['marina']);
    expect(handles('MC.Princess')).toEqual(['pearl']);
    expect(handles('Kelp')).toEqual([null]);
    expect(handles('Shy')).toEqual([null]);

    // A stranger gets the account, but still not the name in the game.
    const [pearl] = players(await battlesOf([])).filter(
      ({ account }) => account?.handle === 'pearl',
    );
    expect(pearl).toMatchObject({
      name: null,
      number: null,
      weapon: { key: '52gal', sub: 'Splash Wall' },
    });
  });

  it('lists the battles others uploaded with you in them, from your side', async () => {
    const mentions = async (handle: string, query = {}) =>
      (
        await app
          .http()
          .get('/api/v1/battles/mentions')
          .query(query)
          .set('Cookie', cookies[handle])
          .expect(200)
      ).body;

    // Marina won the battle that Pearl was in, on the other side.
    const pearls = await mentions('pearl');
    expect(pearls).toMatchObject({
      names: [{ name: 'MC.Princess', number: '2222' }],
      total: 1,
      nextCursor: null,
    });
    expect(pearls.battles).toEqual([
      expect.objectContaining({
        player: expect.objectContaining({ handle: 'marina' }),
        result: 'lose',
        weapon: { key: '52gal', name: '.52 Gal' },
        details: expect.objectContaining({
          ourTeamCount: 64,
          theirTeamCount: 88,
        }),
        // Pearl uploaded this one herself too.
        ownId: expect.any(String),
      }),
    ]);

    // Shy was in one of Marina's battles, and only has a battle of their own.
    const shys = await mentions('hidden');
    expect(shys.total).toBe(1);
    expect(shys.battles[0]).toMatchObject({ ownId: null });

    // Nobody else's list, and nothing without an in-game name to look for.
    await app.http().get('/api/v1/battles/mentions').expect(401);
    cookies.new = await app.signUp('newcomer');
    expect(await mentions('new')).toEqual({
      names: [],
      total: 0,
      battles: [],
      nextCursor: null,
    });
  });

  it("doesn't list battles of players who went private", async () => {
    const setPublic = (isPublic: boolean) =>
      app
        .http()
        .patch('/api/v1/players/me')
        .set('Cookie', cookies.marina)
        .send({ isPublic })
        .expect(200);
    await setPublic(false);
    const { body } = await app
      .http()
      .get('/api/v1/battles/mentions')
      .set('Cookie', cookies.pearl)
      .expect(200);
    expect(body).toMatchObject({ total: 0, battles: [] });
    await setPublic(true);
  });

  it('leaves out players with a private profile', async () => {
    expect(await tags('shy')).toEqual([]);
    await profile('Shy', '3333').expect(404);
    await app
      .http()
      .patch('/api/v1/players/me')
      .set('Cookie', cookies.hidden)
      .send({ isPublic: true })
      .expect(200);
    expect(await find('shy')).toEqual([
      expect.objectContaining({ handle: 'hidden' }),
    ]);
  });

  describe('for someone who signed up but never uploaded', () => {
    const claim = (handle: string, splashtag: object | null) =>
      app
        .http()
        .patch('/api/v1/players/me')
        .set('Cookie', cookies[handle])
        .send({ splashtag });
    const tag = { name: 'Kelp', number: '4242' };
    /** Who Kelp#4242 is in the battles of Marina, as she sees them. */
    const linked = async () => {
      const get = (path: string) =>
        app
          .http()
          .get(`/api/v1/${path}`)
          .set('Cookie', cookies.marina)
          .expect(200);
      const { body } = await get('players/marina/battles');
      const found = new Set();
      for (const { id } of body.battles) {
        const battle = (await get(`battles/${id}`)).body;
        for (const player of battle.players) {
          if (player.name === tag.name && player.number === tag.number) {
            found.add(player.account?.handle ?? null);
          }
        }
      }
      return [...found];
    };

    beforeAll(async () => {
      cookies.kelp = await app.signUp('kelpie');
      cookies.other = await app.signUp('other');
    });

    it('links them once they fill in their name in the game', async () => {
      expect(await linked()).toEqual([null]);
      const { body } = await claim('kelp', tag).expect(200);
      expect(body.splashtag).toEqual(tag);
      expect(await linked()).toEqual(['kelpie']);
      expect((await profile('Kelp', '4242')).body).toMatchObject({
        handle: null,
        claimedBy: 'kelpie',
      });
      const mentions = await app
        .http()
        .get('/api/v1/battles/mentions')
        .set('Cookie', cookies.kelp)
        .expect(200);
      expect(mentions.body.names).toEqual([tag]);
      expect(mentions.body.total).toBeGreaterThan(0);
      // Only they see what they filled in.
      const seen = await app.http().get('/api/v1/players/kelpie').expect(200);
      expect(seen.body).not.toHaveProperty('splashtag');
    });

    it('keeps others from taking a name', async () => {
      await claim('other', tag).expect(409);
      // Pearl uploads battles under this one.
      await claim('other', { name: 'MC.Princess', number: '2222' }).expect(409);
      await claim('pearl', { name: 'MC.Princess', number: '2222' }).expect(200);
      await claim('other', { name: 'Kelp', number: '4/2' }).expect(400);
    });

    it('follows their privacy, and what they take out again', async () => {
      const setPublic = (isPublic: boolean) =>
        app
          .http()
          .patch('/api/v1/players/me')
          .set('Cookie', cookies.kelp)
          .send({ isPublic })
          .expect(200);
      await setPublic(false);
      expect(await linked()).toEqual([null]);
      await setPublic(true);
      expect(await linked()).toEqual(['kelpie']);
      await claim('kelp', null).expect(200);
      expect(await linked()).toEqual([null]);
    });

    it('believes whoever uploads a battle under the name instead', async () => {
      await claim('kelp', tag).expect(200);
      await app
        .upload(
          await app.apiKey(cookies.other),
          uploadedBattle({ our_team_players: [me('Kelp', '4242')] }),
        )
        .expect(201);
      expect(await linked()).toEqual(['other']);
      const mentions = await app
        .http()
        .get('/api/v1/battles/mentions')
        .set('Cookie', cookies.kelp)
        .expect(200);
      expect(mentions.body.names).toEqual([]);
    });
  });

  it('says so when it has never seen someone', async () => {
    await profile('Kelp', '0000').expect(404);
    await profile('kelp', '4242').expect(404);
    await profile('Kelp', '42/42').expect(400);
  });
});
