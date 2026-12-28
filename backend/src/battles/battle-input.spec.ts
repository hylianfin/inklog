import { exportedBattle, uploadedBattle } from '../../test/support/battles.js';
import { battleInputSchema } from './battle-input.js';

describe('battleInputSchema', () => {
  it('reads what uploaders send', () => {
    const { battle, players } = battleInputSchema.parse(
      uploadedBattle({
        rule: 'splat_zones',
        event: '',
        their_team_count: null,
      }),
    );
    expect(battle).toMatchObject({
      rule: 'area',
      knockout: true,
      kill: 8,
      xPowerBefore: 2010.5,
      agent: 's3s',
      playedAt: new Date('2026-12-01T12:00:00Z'),
    });
    expect(battle.details?.event).toBeUndefined();
    expect(players.map(({ team, isMe }) => [team, isMe])).toEqual([
      ['our', true],
      ['our', false],
      ['their', false],
    ]);
  });

  it('reads what stat.ink exports', () => {
    const { battle, players } = battleInputSchema.parse(exportedBattle());
    expect(battle).toMatchObject({
      lobby: 'bankara_open',
      rule: 'yagura',
      knockout: false,
      rankAfter: 's+',
      agent: 's3s',
      agentVersion: 'v0.7.0',
      playedAt: new Date('2026-12-01T12:00:00Z'),
      details: { ourTeamCount: 40, theirTeamCount: 88 },
    });
    expect(battle.privateNote).toBeUndefined();
    expect(players[0]).toMatchObject({
      isMe: true,
      weapon: 'wakaba',
      species: 'octoling',
      gears: {
        headgear: {
          primary: 'ink_saver_main',
          secondary: ['swim_speed_up', null],
        },
      },
    });
  });

  it("keeps a weapon that isn't in the catalogue yet", () => {
    const { battle } = battleInputSchema.parse(
      uploadedBattle({ weapon: 'brand_new_brella' }),
    );
    expect(battle.weapon).toBe('brand_new_brella');
  });

  it("drops a detail it can't read, but not the battle", () => {
    const { battle } = battleInputSchema.parse(
      uploadedBattle({
        our_team_color: 'pink',
        link_url: 'javascript:alert(1)',
      }),
    );
    expect(battle.details?.ourTeamColor).toBeUndefined();
    expect(battle.linkUrl).toBeUndefined();
  });

  it("falls back to the player's own row on the scoreboard", () => {
    const { kill: _, weapon: __, ...rest } = uploadedBattle();
    const { battle } = battleInputSchema.parse({
      ...rest,
      our_team_players: [{ me: 'yes', kill: 12, weapon: 'wakaba' }],
    });
    expect(battle).toMatchObject({ kill: 12, weapon: 'wakaba' });
  });

  it.each([
    ['a Salmon Run shift', { stage: 'aramaki', waves: [] }],
    ['a number that is out of range', uploadedBattle({ kill: 100 })],
    ['a time before the game existed', uploadedBattle({ start_at: 1000 })],
    [
      'a replay code with a typo',
      uploadedBattle({ inklog: { replay_code: 'X' } }),
    ],
    ['something else entirely', 'hello'],
  ])('refuses %s', (_, input) => {
    expect(battleInputSchema.safeParse(input).success).toBe(false);
  });
});
