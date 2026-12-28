import { randomUUID } from 'node:crypto';

const START = Date.UTC(2026, 11, 1, 12) / 1000;

/** What an uploader sends. */
export function uploadedBattle(overrides: Record<string, unknown> = {}) {
  return {
    uuid: randomUUID(),
    lobby: 'xmatch',
    rule: 'area',
    stage: 'yunohana',
    weapon: '52gal',
    result: 'win',
    knockout: 'yes',
    rank_in_team: 1,
    kill: 8,
    assist: 2,
    kill_or_assist: 10,
    death: 4,
    special: 3,
    inked: 1100,
    medals: ['#1 Splat Zone Hero'],
    x_power_before: 2010.5,
    our_team_players: [
      {
        me: 'yes',
        rank_in_team: 1,
        name: 'Me',
        number: '1234',
        weapon: '52gal',
      },
      {
        me: 'no',
        rank_in_team: 2,
        name: 'Friend',
        number: '5678',
        weapon: 'wakaba',
      },
    ],
    their_team_players: [
      {
        me: 'no',
        rank_in_team: 1,
        name: 'Rival',
        number: '9012',
        weapon: 'splatcharger',
      },
    ],
    agent: 's3s',
    agent_version: 'v0.7.0',
    automated: 'yes',
    start_at: START,
    end_at: START + 180,
    ...overrides,
  };
}

/** One line of a stat.ink export. */
export function exportedBattle(overrides: Record<string, unknown> = {}) {
  const at = (time: number) => ({
    time,
    iso8601: new Date(time * 1000).toISOString(),
  });
  const named = (key: string) => ({ key, name: { en_US: key, ja_JP: key } });
  const member = (me: boolean, name: string, weapon: string) => ({
    me,
    rank_in_team: 1,
    name,
    number: '1234',
    splashtag_title: null,
    weapon: { ...named(weapon), type: named('shooter') },
    kill: 5,
    assist: 1,
    kill_or_assist: 6,
    death: 3,
    special: 2,
    signal: null,
    inked: 900,
    disconnected: false,
    crown: false,
    crown_type: null,
    species: named('octoling'),
    gears: {
      headgear: {
        primary_ability: named('ink_saver_main'),
        secondary_abilities: [named('swim_speed_up'), null],
      },
      clothing: null,
      shoes: null,
    },
  });
  return {
    id: randomUUID(),
    url: 'https://stat.ink/@someone/spl3/battle',
    images: { judge: null, results: null, gear: null },
    user: { id: 1, name: 'Someone', screen_name: 'someone' },
    uuid: randomUUID(),
    lobby: named('bankara_open'),
    rule: { ...named('yagura'), aliases: ['tower_control'] },
    stage: named('gonzui'),
    weapon: named('wakaba'),
    result: 'lose',
    knockout: false,
    rank_in_team: 1,
    kill: 5,
    assist: 1,
    kill_or_assist: 6,
    death: 3,
    special: 2,
    signal: null,
    inked: 900,
    medals: null,
    our_team_inked: null,
    our_team_percent: null,
    our_team_count: 40,
    their_team_count: 88,
    rank_after: named('s+'),
    x_power_before: null,
    our_team_members: [member(true, 'Me', 'wakaba')],
    their_team_members: [member(false, 'Rival', 'splatcharger')],
    third_team_members: null,
    note: null,
    private_note: false,
    link_url: null,
    game_version: '10.0.0',
    user_agent: { name: 's3s', version: 'v0.7.0' },
    automated: true,
    start_at: at(START),
    end_at: at(START + 300),
    created_at: at(START + 600),
    ...overrides,
  };
}
