import { randomUUID } from 'node:crypto';
import { createTestApp, type TestApp } from './support/app.js';
import { uploadedBattle } from './support/battles.js';

const MINUTE = 60;

describe('Stats (e2e)', () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  const stats = async (handle: string, path: string) =>
    (
      await app
        .http()
        .get(`/api/v1/players/${handle}/stats/${path}`)
        .expect(200)
    ).body;
  const at = (iso: string) => Date.parse(iso) / 1000;

  it('sums up battles, and leaves draws out of the win rate', async () => {
    const key = await app.apiKey(await app.signUp('summer'));
    const battles = [
      { result: 'win', kill: 10, death: 2, stage: 'yunohana' },
      { result: 'win', kill: 5, death: 3, stage: 'yunohana' },
      { result: 'lose', kill: 3, death: 5, stage: 'gonzui' },
      { result: 'draw', kill: 0, death: 0, stage: 'gonzui' },
    ];
    for (const battle of battles) {
      await app.upload(key, uploadedBattle(battle)).expect(201);
    }
    expect(await stats('summer', 'summary')).toMatchObject({
      battles: 4,
      wins: 2,
      losses: 1,
      winRate: 66.7,
      killRatio: 1.8,
      avgKill: 4.5,
      avgDeath: 2.5,
      avgInked: 1100,
    });
    expect(await stats('summer', 'breakdown?by=stage')).toEqual([
      expect.objectContaining({ key: 'gonzui', battles: 2, winRate: 0 }),
      expect.objectContaining({
        key: 'yunohana',
        name: 'Scorch Gorge',
        battles: 2,
        winRate: 100,
      }),
    ]);
    // An alias finds the same battles as the key.
    expect(await stats('summer', 'summary?rule=splat_zones')).toMatchObject({
      battles: 4,
    });
    expect(await stats('summer', 'summary?rule=hoko')).toMatchObject({
      battles: 0,
      winRate: null,
      killRatio: null,
    });
  });

  it("puts battles in weeks of the player's own time zone", async () => {
    const key = await app.apiKey(await app.signUp('trender'));
    // Sunday 23:30 in UTC, but already Monday in Paris.
    await app
      .upload(key, uploadedBattle({ start_at: at('2026-12-06T23:30:00Z') }))
      .expect(201);
    const [utc] = await stats('trender', 'trend');
    expect(utc).toMatchObject({ start: '2026-11-30', battles: 1, avgKill: 8 });
    const [paris] = await stats('trender', 'trend?timeZone=Europe/Paris');
    expect(paris.start).toBe('2026-12-07');
    await app
      .http()
      .get("/api/v1/players/trender/stats/trend?timeZone=x';drop")
      .expect(400);
  });

  it('counts a weapon once per battle in matchups', async () => {
    const key = await app.apiKey(await app.signUp('matcher'));
    const enemies = (...weapons: string[]) => ({
      their_team_players: weapons.map((weapon) => ({ me: 'no', weapon })),
    });
    await app.upload(
      key,
      uploadedBattle({ ...enemies('wakaba', 'wakaba'), result: 'win' }),
    );
    await app.upload(
      key,
      uploadedBattle({ ...enemies('wakaba', '52gal'), result: 'lose' }),
    );
    expect(await stats('matcher', 'matchups?minBattles=1')).toEqual([
      expect.objectContaining({ key: 'wakaba', battles: 2, winRate: 50 }),
      expect.objectContaining({ key: '52gal', battles: 1, winRate: 0 }),
    ]);
    expect(await stats('matcher', 'matchups?minBattles=2')).toHaveLength(1);
  });

  it('shows how results change during a long session', async () => {
    const key = await app.apiKey(await app.signUp('tilter'));
    const start = at('2026-12-01T18:00:00Z');
    // Seven battles in a row: five wins, then two losses.
    for (let i = 0; i < 7; i++) {
      await app.upload(
        key,
        uploadedBattle({
          start_at: start + i * 10 * MINUTE,
          result: i < 5 ? 'win' : 'lose',
        }),
      );
    }
    // After a long break the count starts again.
    await app.upload(
      key,
      uploadedBattle({ start_at: start + 300 * MINUTE, result: 'lose' }),
    );
    expect(await stats('tilter', 'sessions')).toEqual([
      { fromBattle: 1, battles: 6, wins: 5, losses: 1, winRate: 83.3 },
      { fromBattle: 6, battles: 2, wins: 0, losses: 2, winRate: 0 },
    ]);
  });

  it('counts a battle once in the meta, without its uploaders', async () => {
    const fresh = await createTestApp();
    try {
      const uuid = randomUUID();
      const now = Math.floor(Date.now() / 1000) - 3600;
      const player = (weapon: string, me = false) => ({
        me: me ? 'yes' : 'no',
        weapon,
      });
      const one = await fresh.apiKey(await fresh.signUp('one'));
      const two = await fresh.apiKey(await fresh.signUp('two'));
      await fresh
        .upload(
          one,
          uploadedBattle({
            uuid,
            start_at: now,
            result: 'win',
            our_team_players: [player('52gal', true), player('wakaba')],
            their_team_players: [player('splatcharger')],
          }),
        )
        .expect(201);
      // The same battle, from the losing side.
      await fresh
        .upload(
          two,
          uploadedBattle({
            uuid,
            start_at: now,
            result: 'lose',
            our_team_players: [player('splatcharger', true)],
            their_team_players: [player('52gal'), player('wakaba')],
          }),
        )
        .expect(201);
      await fresh
        .upload(one, uploadedBattle({ start_at: now, lobby: 'private' }))
        .expect(201);
      const { body } = await fresh
        .http()
        .get('/api/v1/meta/weapons')
        .expect(200);
      expect(body).toEqual([
        expect.objectContaining({
          key: 'splatcharger',
          type: 'Charger',
          uses: 1,
          winRate: 0,
        }),
        expect.objectContaining({
          key: 'wakaba',
          uses: 1,
          winRate: 100,
          usage: 50,
        }),
      ]);
    } finally {
      await fresh.close();
    }
  });

  describe('in detail', () => {
    // Each battle has the uploader, a friend and two rivals.
    const member = (name: string, numbers: object = {}) => ({
      me: 'no',
      name,
      number: '1000',
      weapon: 'wakaba',
      kill: 4,
      assist: 0,
      death: 4,
      special: 2,
      inked: 1000,
      ...numbers,
    });
    const battle = (hour: number, overrides: object = {}) => {
      const mine = { kill: 4, assist: 0, death: 4, special: 2, inked: 1000 };
      const numbers = { ...mine, ...overrides };
      const start = at(`2026-12-05T${String(hour).padStart(2, '0')}:00:00Z`);
      return uploadedBattle({
        ...numbers,
        our_team_players: [
          { ...member('Me', numbers), me: 'yes' },
          member('Buddy'),
        ],
        their_team_players: [member('Rival'), member('Other')],
        start_at: start,
        end_at: start + 2 * MINUTE,
      });
    };
    let cookie: string;

    beforeAll(async () => {
      cookie = await app.signUp('precise');
      const key = await app.apiKey(cookie);
      const battles = [
        battle(8, { result: 'lose' }),
        battle(13, { result: 'win', kill: 12, death: 0 }),
        battle(14, { result: 'win' }),
        battle(20, { result: 'win' }),
      ];
      for (const item of battles) {
        await app.upload(key, item).expect(201);
      }
    });

    it('scores someone like the others in the battle at 1', async () => {
      const same = await stats('precise', 'details?to=2026-12-05T10:00:00Z');
      expect(same.score).toMatchObject({
        battles: 1,
        score: 1,
        kills: 1,
        survival: 1,
        specials: 1,
        ink: 1,
      });
    });

    it('counts kills and staying alive double', async () => {
      const { score } = await stats(
        'precise',
        'details?from=2026-12-05T13:00:00Z&to=2026-12-05T14:00:00Z',
      );
      // 12 kills against 4 is 24 / 16, and no deaths is the most there is.
      expect(score).toMatchObject({ kills: 1.5, survival: 2 });
      expect(score.score).toBeCloseTo((2 * 1.5 + 2 * 2 + 1 + 1) / 6, 2);
    });

    it('works out rates, shares of the team and streaks', async () => {
      const { perMinute, streaks } = await stats('precise', 'details');
      // 24 kills, 12 deaths and 4,000 points in four battles of two minutes.
      expect(perMinute).toMatchObject({ kill: 3, death: 1.5, inked: 500 });
      // Of 24 + 16 kills, and of 8,000 points.
      expect(perMinute).toMatchObject({ killShare: 60, inkShare: 50 });
      expect(streaks).toEqual({
        current: 3,
        currentResult: 'win',
        bestWin: 3,
        recentWins: 3,
        recentLosses: 1,
      });
    });

    it("has nothing to say about battles without the others' numbers", async () => {
      await app.signUp('blank');
      const { score, perMinute, streaks } = await stats('blank', 'details');
      expect(score).toMatchObject({ battles: 0, score: null });
      expect(perMinute).toMatchObject({ kill: null, killShare: null });
      expect(streaks).toMatchObject({ current: 0, currentResult: null });
    });

    it('splits the day where the player is', async () => {
      const times = await stats('precise', 'times?timeZone=Asia/Tokyo');
      // 17:00, 22:00, 23:00 and 05:00 the next day.
      expect(
        times.map((time: any) => [time.fromHour, time.battles, time.winRate]),
      ).toEqual([
        [0, 1, 100],
        [12, 1, 0],
        [18, 2, 100],
      ]);
    });

    it('names teammates to the player only', async () => {
      const path = '/api/v1/players/precise/stats/teammates';
      const { body } = await app
        .http()
        .get(path)
        .set('Cookie', cookie)
        .expect(200);
      expect(body).toEqual([
        {
          name: 'Buddy',
          number: '1000',
          handle: null,
          battles: 4,
          wins: 3,
          losses: 1,
          winRate: 75,
          lastPlayedAt: '2026-12-05T20:00:00Z',
        },
      ]);
      await app.http().get(path).expect(403);
    });
  });
});
