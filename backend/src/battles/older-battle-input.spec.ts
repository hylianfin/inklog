import first from '../../test/support/statink/splatoon.json' with { type: 'json' };
import second from '../../test/support/statink/splatoon-2.json' with { type: 'json' };
import {
  olderBattleInputSchemas,
  parseExportedBattle,
  uuidV5,
} from './older-battle-input.js';

const two = (battle: object) =>
  olderBattleInputSchemas['splatoon-2'].parse(battle).battle;

describe('Battles of the older games', () => {
  it('reads what stat.ink exports for the first game', () => {
    const { battle, players } = parseExportedBattle(first).data!;
    expect(battle).toMatchObject({
      game: 'splatoon',
      lobby: 'ranked',
      rule: 'area',
      stage: 'shottsuru',
      weapon: 'sshooter_collabo',
      result: 'win',
      knockout: true,
      kill: 4,
      death: 0,
      rankAfter: 's',
      details: {
        rankBeforeExp: 54,
        rankAfterExp: 58,
        rankExpChange: 4,
        ourTeamColor: '3d1691',
      },
    });
    // It never counted assists.
    expect(battle.assist).toBeUndefined();
    expect(players).toHaveLength(8);
    expect(players.filter(({ isMe }) => isMe)).toEqual([
      expect.objectContaining({
        team: 'our',
        gears: expect.objectContaining({
          shoes: expect.objectContaining({ primary: 'stealth_jump' }),
        }),
      }),
    ]);
  });

  it('reads what stat.ink exports for Splatoon 2', () => {
    const { battle, players } = parseExportedBattle(second).data!;
    expect(battle).toMatchObject({
      game: 'splatoon-2',
      lobby: 'regular',
      stage: 'mozuku',
      weapon: 'kelvin525_becchu',
      kill: 3,
      assist: 3,
      special: 5,
      // The scoreboard's 2051 without the winners' 1000.
      inked: 1051,
      agent: 'splatnet2statink',
      details: { ourTeamPercent: 56.4, splatnetNumber: 731 },
    });
    expect(players.find(({ isMe }) => isMe)?.gears?.headgear?.name).toBe(
      'Matte Bike Helmet',
    );
    expect(players.find(({ team }) => team === 'their')?.inked).toBe(1109);
  });

  it("makes the ids that stat.ink's uploaders make", () => {
    // From stat.ink's documentation.
    expect(uuidV5('73cf052a-fd0b-11e7-a5ee-001b21a098c2', '42@abc123')).toBe(
      '666cdcb7-aad2-5bc6-bb02-940d2c2f8301',
    );
  });

  it("understands the game's own ids, and every kind of lobby", () => {
    expect(
      two({ lobby: 'standard', rule: 'nawabari', stage: '#4', weapon: '#40' }),
    ).toMatchObject({ lobby: 'regular', stage: 'ama', weapon: 'sshooter' });
    const lobbyOf = (lobby: string, mode: string) =>
      two({ lobby, mode, rule: 'area' }).lobby;
    expect(lobbyOf('standard', 'gachi')).toBe('ranked');
    expect(lobbyOf('squad_2', 'gachi')).toBe('league_pair');
    expect(lobbyOf('squad_4', 'gachi')).toBe('league_team');
    expect(lobbyOf('fest_normal', 'fest')).toBe('splatfest_normal');
    expect(lobbyOf('fest_pro', 'fest')).toBe('splatfest_pro');
    expect(lobbyOf('private', 'gachi')).toBe('private');
  });

  it('refuses battles from before the game, and things that are none', () => {
    const { success } = olderBattleInputSchemas['splatoon-2'].safeParse({
      rule: 'area',
      start_at: Date.UTC(2016, 0, 1) / 1000,
    });
    expect(success).toBe(false);
    expect(parseExportedBattle({ map: 'ama' }).success).toBe(false);
    expect(parseExportedBattle(null).success).toBe(false);
  });
});
