import { createTestApp, type TestApp } from './support/app.js';
import { uploadedBattle } from './support/battles.js';

describe('Friends and teams (e2e)', () => {
  let app: TestApp;
  const cookies: Record<string, string> = {};
  beforeAll(async () => {
    app = await createTestApp();
    const now = Math.floor(Date.now() / 1000);
    for (const handle of ['agent3', 'agent4', 'agent8']) {
      cookies[handle] = await app.signUp(handle);
      const key = await app.apiKey(cookies[handle]);
      await app
        .upload(
          key,
          uploadedBattle({
            start_at: now - 600,
            result: handle === 'agent4' ? 'lose' : 'win',
          }),
        )
        .expect(201);
    }
  });
  afterAll(() => app.close());

  const as = (
    handle: string,
    method: 'get' | 'post' | 'put' | 'patch' | 'delete',
    path: string,
  ) => app.http()[method](`/api/v1/${path}`).set('Cookie', cookies[handle]);
  const feedOf = async (handle: string, path = 'feed') =>
    (await as(handle, 'get', path).expect(200)).body.battles
      .map((battle: any) => battle.player.handle)
      .sort();

  it('shows the battles of the players you follow', async () => {
    expect(await feedOf('agent3')).toEqual(['agent3']);
    await as('agent3', 'put', 'players/agent4/follow').expect(204);
    await as('agent3', 'put', 'players/agent4/follow').expect(204);
    expect(await feedOf('agent3')).toEqual(['agent3', 'agent4']);
    const { body } = await as('agent3', 'get', 'players/agent4').expect(200);
    expect(body).toMatchObject({ followers: 1, isFollowing: true });
    expect(body).not.toHaveProperty('email');

    await as('agent3', 'delete', 'players/agent4/follow').expect(204);
    expect(await feedOf('agent3')).toEqual(['agent3']);
    await as('agent3', 'put', 'players/me/follow').expect(400);
  });

  it('finds players by the start of their name', async () => {
    const find = async (search: string) =>
      (
        await app.http().get('/api/v1/players').query({ search }).expect(200)
      ).body.map((player: any) => player.handle);
    expect(await find('@AGENT')).toEqual(['agent3', 'agent4', 'agent8']);
    expect(await find('agent8')).toEqual(['agent8']);
    expect(await find('%')).toEqual([]);
    expect(await find('agent_')).toEqual([]);
  });

  it('lists players with their totals, and those you follow', async () => {
    const list = async (query: string) =>
      (await as('agent3', 'get', `players?${query}`).expect(200)).body;
    expect(await list('')).toEqual([
      expect.objectContaining({ handle: 'agent3', isMe: true }),
      {
        handle: 'agent4',
        displayName: 'agent4',
        avatarUrl: null,
        battles: 1,
        winRate: 0,
        mainWeapon: '.52 Gal',
        isFollowing: false,
        isMe: false,
      },
      expect.objectContaining({ handle: 'agent8', winRate: 100 }),
    ]);
    await as('agent3', 'put', 'players/agent8/follow').expect(204);
    expect(await list('following=true')).toEqual([
      expect.objectContaining({ handle: 'agent8', isFollowing: true }),
    ]);
    await as('agent3', 'delete', 'players/agent8/follow').expect(204);
    expect(await list('following=true')).toEqual([]);
    await app.http().get('/api/v1/players').expect(200);
  });

  it('runs a team from the first invite to the last member', async () => {
    const { body: team } = await as('agent3', 'post', 'teams')
      .send({ name: 'Squidbeak' })
      .expect(201);
    await as('agent4', 'get', `teams/${team.id}`).expect(404);
    await as('agent4', 'post', 'teams/join')
      .send({ inviteCode: team.inviteCode })
      .expect(200);

    // Teammates see each other's battles, even on a private profile.
    await as('agent4', 'patch', 'players/me')
      .send({ isPublic: false })
      .expect(200);
    expect(await feedOf('agent3', `teams/${team.id}/battles`)).toEqual([
      'agent3',
      'agent4',
    ]);
    await as('agent3', 'get', 'players/agent4/stats/summary').expect(200);
    await as('agent8', 'get', 'players/agent4/stats/summary').expect(403);

    const { body: board } = await as(
      'agent4',
      'get',
      `teams/${team.id}/leaderboard`,
    ).expect(200);
    expect(board.map((row: any) => [row.handle, row.winRate])).toEqual([
      ['agent3', 100],
      ['agent4', 0],
    ]);

    // Only the owner can change the invite or remove someone.
    await as('agent4', 'post', `teams/${team.id}/invite`).expect(403);
    await as('agent4', 'delete', `teams/${team.id}/members/agent3`).expect(403);
    await as('agent3', 'post', `teams/${team.id}/invite`).expect(200);
    await as('agent8', 'post', 'teams/join')
      .send({ inviteCode: team.inviteCode })
      .expect(404);

    // When the owner leaves, the team goes to the next member.
    await as('agent3', 'delete', `teams/${team.id}/members/agent3`).expect(204);
    await as('agent3', 'get', `teams/${team.id}`).expect(404);
    const { body: after } = await as(
      'agent4',
      'get',
      `teams/${team.id}`,
    ).expect(200);
    expect(after.role).toBe('owner');
    await as('agent4', 'delete', `teams/${team.id}/members/agent4`).expect(204);
    await as('agent4', 'get', 'teams').expect(200, []);
  });
});
