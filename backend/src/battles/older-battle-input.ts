import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  canonicalKey,
  type CatalogKind,
  type Game,
} from '../catalog/catalog.js';
import type { BattleDetails, NewBattlePlayer } from '../database/schema.js';
import {
  amount,
  battleInputSchema,
  color,
  count,
  flag,
  integer,
  isRecord,
  key,
  lenient,
  type ParsedBattle,
  percent,
  points,
  power,
  text,
  timeSince,
  withoutBlanks,
} from './battle-input.js';

/**
 * Reads battles of Splatoon and Splatoon 2 in the formats stat.ink has for them.
 * They're alike, and nothing like the one for Splatoon 3. Both come in two
 * shapes, and this accepts either:
 *
 * - what uploaders send: `"stage": "ama"`, `"knock_out": "yes"`;
 * - what stat.ink's API and exports contain: `"map": {"key": "ama", …}`,
 *   `"knock_out": true`, and `my_team_final_percent` in the first game.
 */

type OlderGame = Exclude<Game, 'splatoon-3'>;

/** Splatoon 2's uploaders send the game's own ids, as "#40". */
const olderKey = z.union([z.string().regex(/^#\d{1,5}$/), key]);

/** stat.ink exports colours as `{"hue": 260, "rgb": "3d1691"}`. */
const rgb = z
  .union([z.string(), z.object({ rgb: z.string() })])
  .transform((value) => (typeof value === 'string' ? value : value.rgb))
  .pipe(color);

const theme = z
  .union([
    z.string(),
    z.object({ name: z.string() }).transform(({ name }) => name),
    z
      .object({ name: z.object({ en_US: z.string() }) })
      .transform(({ name }) => name.en_US),
  ])
  .pipe(text(64));

const gear = z.preprocess(
  withoutBlanks,
  z.object({
    /** Uploaders send a key or an id here, which doesn't say its name. */
    gear: lenient(z.object({ name: z.object({ en_US: text(64) }) })),
    primary_ability: lenient(key),
    // splatnet2statink sends "" for a slot that is locked or empty.
    secondary_abilities: lenient(
      z
        .array(z.union([key, z.literal('').transform(() => null), z.null()]))
        .max(3),
    ),
  }),
);

const player = z.preprocess(
  withoutBlanks,
  z.object({
    team: z.enum(['my', 'his']),
    is_me: flag.default(false),
    rank_in_team: lenient(integer(1, 4)),
    name: lenient(text(32)),
    weapon: lenient(olderKey),
    kill: count.optional(),
    death: count.optional(),
    kill_or_assist: count.optional(),
    special: count.optional(),
    point: points.optional(),
    species: lenient(key),
    splatnet_id: lenient(z.string().regex(/^[0-9a-z]{1,32}$/i)),
  }),
);
type PlayerInput = z.output<typeof player>;

const battle = (game: OlderGame) => {
  const time =
    game === 'splatoon'
      ? timeSince(Date.UTC(2015, 4, 1), 'Splatoon')
      : timeSince(Date.UTC(2017, 2, 1), 'Splatoon 2');
  return z.object({
    /** stat.ink takes any text here, but an UUID is what it recommends. */
    uuid: lenient(z.uuid().toLowerCase()),
    /** stat.ink's own number. Only its API and its exports have one. */
    id: lenient(integer(1, Number.MAX_SAFE_INTEGER)),
    splatnet_number: lenient(integer(1, 1_000_000_000)),
    lobby: olderKey.optional(),
    mode: olderKey.optional(),
    rule: olderKey.optional(),
    stage: olderKey.optional(),
    weapon: olderKey.optional(),
    result: z.enum(['win', 'lose', 'draw']).optional(),
    knock_out: flag.optional(),
    rank_in_team: lenient(integer(1, 4)),
    kill: count.optional(),
    death: count.optional(),
    kill_or_assist: count.optional(),
    special: count.optional(),
    my_point: points.optional(),
    nawabari_bonus: lenient(points),

    rank: lenient(key),
    rank_exp: lenient(integer(0, 99)),
    rank_after: lenient(key),
    rank_exp_after: lenient(integer(0, 99)),
    level: lenient(amount),
    level_after: lenient(amount),
    cash: lenient(amount),
    cash_after: lenient(amount),
    x_power: lenient(power),
    x_power_after: lenient(power),
    league_point: lenient(power),
    estimate_gachi_power: lenient(power),
    fest_power: lenient(power),
    my_team_fest_theme: lenient(theme),
    his_team_fest_theme: lenient(theme),

    my_team_point: lenient(points),
    his_team_point: lenient(points),
    my_team_final_point: lenient(points),
    his_team_final_point: lenient(points),
    my_team_percent: lenient(percent),
    his_team_percent: lenient(percent),
    my_team_final_percent: lenient(percent),
    his_team_final_percent: lenient(percent),
    my_team_count: lenient(integer(0, 100)),
    his_team_count: lenient(integer(0, 100)),
    my_team_color: lenient(rgb),
    his_team_color: lenient(rgb),

    gears: lenient(
      z.preprocess(
        withoutBlanks,
        z.object({
          headgear: gear.optional(),
          clothing: gear.optional(),
          shoes: gear.optional(),
        }),
      ),
    ),
    players: z.array(player).max(8).default([]),

    note: lenient(text(2000)),
    private_note: lenient(text(2000)),
    link_url: lenient(z.url({ protocol: /^https?$/ }).max(2000)),
    agent: lenient(
      z.union([
        z.string().transform((name) => ({ name, version: undefined })),
        z.object({ name: z.string(), version: z.string().nullish() }),
      ]),
    ),
    agent_version: lenient(text(255)),
    start_at: time.optional(),
    end_at: time.optional(),
    register_at: lenient(time),
  });
};
type BattleInput = z.output<ReturnType<typeof battle>>;

const schemaFor = (game: OlderGame) =>
  z
    .preprocess((value) => {
      if (!isRecord(value)) {
        return value;
      }
      const input = withoutBlanks(value) as Record<string, unknown>;
      input.stage ??= input.map;
      return input;
    }, battle(game))
    .refine((input) => input.lobby || input.rule, {
      error: 'a battle needs a lobby or a rule',
      path: ['rule'],
    })
    .transform((input) => toParsedBattle(input, game));

export const olderBattleInputSchemas: Record<
  OlderGame,
  ReturnType<typeof schemaFor>
> = {
  splatoon: schemaFor('splatoon'),
  'splatoon-2': schemaFor('splatoon-2'),
};

/** Reads a battle that stat.ink exported, of whichever game it is. */
export function parseExportedBattle(value: unknown) {
  // Splatoon 3's have a "stage". Only Splatoon 2's say the mode by itself: in
  // the first game's it's a part of the rule.
  if (!isRecord(value) || !('map' in value)) {
    return battleInputSchema.safeParse(value);
  }
  const game =
    'mode' in value || 'splatnet_number' in value ? 'splatoon-2' : 'splatoon';
  return olderBattleInputSchemas[game].safeParse(value);
}

function toParsedBattle(input: BattleInput, game: OlderGame): ParsedBattle {
  const canonical = (kind: CatalogKind, value: string | undefined) =>
    value && canonicalKey(kind, value, game);
  const rule = canonical('rules', input.rule);
  const me = input.players.find(({ is_me }) => is_me);
  const kill = input.kill ?? me?.kill;
  const killOrAssist = input.kill_or_assist ?? me?.kill_or_assist;

  /** The scoreboard counts the winners' bonus as ink. It isn't. */
  const winners =
    input.result === 'win' ? 'my' : input.result === 'lose' ? 'his' : null;
  const inked = (point: number | undefined, team: PlayerInput['team']) => {
    const bonus =
      rule === 'nawabari' && team === winners
        ? (input.nawabari_bonus ?? 1000)
        : 0;
    return point === undefined ? undefined : Math.max(0, point - bonus);
  };

  // Splatoon 2 counts the number after S+. The first game has points up to 99.
  const isSPlus = game === 'splatoon-2';
  const expOf = (rank: string | undefined, exp: number | undefined) =>
    isSPlus && rank !== 's+' ? undefined : exp;
  const before = expOf(input.rank, input.rank_exp);
  const after = expOf(input.rank_after, input.rank_exp_after);
  const sameRank = input.rank !== undefined && input.rank === input.rank_after;

  const details: BattleDetails = {
    ourTeamInked: input.my_team_point ?? input.my_team_final_point,
    theirTeamInked: input.his_team_point ?? input.his_team_final_point,
    ourTeamPercent: input.my_team_percent ?? input.my_team_final_percent,
    theirTeamPercent: input.his_team_percent ?? input.his_team_final_percent,
    ourTeamCount: input.my_team_count,
    theirTeamCount: input.his_team_count,
    ourTeamColor: input.my_team_color,
    theirTeamColor: input.his_team_color,
    ourTeamTheme: input.my_team_fest_theme,
    theirTeamTheme: input.his_team_fest_theme,
    levelBefore: input.level,
    levelAfter: input.level_after,
    rankBefore: input.rank,
    rankBeforeSPlus: isSPlus ? before : undefined,
    rankAfterSPlus: isSPlus ? after : undefined,
    rankBeforeExp: isSPlus ? undefined : before,
    rankAfterExp: isSPlus ? undefined : after,
    rankExpChange:
      !isSPlus && sameRank && before !== undefined && after !== undefined
        ? after - before
        : undefined,
    festPower: input.fest_power,
    cashBefore: input.cash,
    cashAfter: input.cash_after,
    leaguePower: input.league_point,
    rankedPower: input.estimate_gachi_power,
    splatnetNumber: input.splatnet_number,
    statinkId: input.id,
  };

  return {
    battle: {
      game,
      clientUuid: input.uuid ?? uuidOf(input, game, me),
      lobby: lobbyOf(input, game, rule),
      rule,
      stage: canonical('stages', input.stage),
      weapon: canonical('weapons', input.weapon ?? me?.weapon),
      result: input.result,
      knockout: input.knock_out,
      rankInTeam: input.rank_in_team ?? me?.rank_in_team,
      kill,
      assist: assists(kill, killOrAssist),
      killOrAssist,
      death: input.death ?? me?.death,
      special: input.special ?? me?.special,
      inked: inked(input.my_point ?? me?.point, 'my'),
      rankAfter: input.rank_after,
      xPowerBefore: input.x_power,
      xPowerAfter: input.x_power_after,
      details,
      note: input.note,
      privateNote: input.private_note,
      linkUrl: input.link_url,
      agent: input.agent?.name.slice(0, 64),
      agentVersion: input.agent_version ?? input.agent?.version?.slice(0, 255),
      playedAt:
        input.start_at ?? input.end_at ?? input.register_at ?? new Date(),
      endedAt: input.end_at,
    },
    players: input.players
      // Their own team first, as it is in battles of Splatoon 3.
      .toSorted((a, b) => Number(a.team === 'his') - Number(b.team === 'his'))
      .map((p): ParsedBattle['players'][number] => ({
        team: p.team === 'my' ? 'our' : 'their',
        isMe: p === me && p.team === 'my',
        rankInTeam: p.rank_in_team,
        name: p.name,
        weapon: canonical('weapons', p.weapon),
        kill: p.kill,
        assist: assists(p.kill, p.kill_or_assist),
        killOrAssist: p.kill_or_assist,
        death: p.death,
        special: p.special,
        inked: inked(p.point, p.team),
        species: p.species,
        // The other players' gear isn't in these formats.
        gears: p === me ? toGears(input.gears) : undefined,
      })),
  };
}

const assists = (kill?: number, killOrAssist?: number) =>
  kill === undefined || killOrAssist === undefined
    ? undefined
    : Math.max(0, killOrAssist - kill);

function toGears(gears: BattleInput['gears']): NewBattlePlayer['gears'] {
  const toGear = (value: z.output<typeof gear> | undefined) =>
    value && {
      name: value.gear?.name.en_US,
      primary: value.primary_ability,
      secondary: value.secondary_abilities ?? [],
    };
  return (
    gears && {
      headgear: toGear(gears.headgear),
      clothing: toGear(gears.clothing),
      shoes: toGear(gears.shoes),
    }
  );
}

/** One key for what stat.ink spreads over a lobby, a mode and a rule. */
function lobbyOf(
  { lobby, mode }: BattleInput,
  game: OlderGame,
  rule: string | undefined,
): string | undefined {
  if (lobby === 'private' || mode === 'private') return 'private';
  const isTwo = game === 'splatoon-2';
  if (mode === 'fest' || lobby?.startsWith('fest')) {
    if (!isTwo) return 'splatfest';
    if (lobby === 'fest_normal') return 'splatfest_normal';
    return lobby === 'squad_4' ? 'splatfest_team' : 'splatfest_pro';
  }
  if (lobby?.startsWith('squad_')) {
    if (!isTwo) return lobby;
    return lobby === 'squad_2' ? 'league_pair' : 'league_team';
  }
  if (lobby !== undefined && lobby !== 'standard') return lobby;
  if (mode === 'gachi' || mode === 'regular') {
    return mode === 'gachi' ? 'ranked' : 'regular';
  }
  if (rule === undefined) return undefined;
  return rule === 'nawabari' ? 'regular' : 'ranked';
}

/** The namespace stat.ink set aside for ids made from SplatNet 2's numbers. */
const SPLATNET_2 = '73cf052a-fd0b-11e7-a5ee-001b21a098c2';
/** InkLog's own, for battles that only have stat.ink's number. */
const STATINK = 'b2f0a3c4-5d17-4c0e-9a86-1f3f0e6d7c25';

/**
 * stat.ink's exports leave out the id a battle was uploaded with. Uploaders for
 * Splatoon 2 make it like this, so one that was sent here as well is found.
 */
function uuidOf(
  { id, splatnet_number }: BattleInput,
  game: OlderGame,
  me: PlayerInput | undefined,
): string | undefined {
  if (splatnet_number && me?.splatnet_id) {
    return uuidV5(SPLATNET_2, `${splatnet_number}@${me.splatnet_id}`);
  }
  return id === undefined ? undefined : uuidV5(STATINK, `${game}/${id}`);
}

export function uuidV5(namespace: string, name: string): string {
  const bytes = createHash('sha1')
    .update(Buffer.from(namespace.replaceAll('-', ''), 'hex'))
    .update(name)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return bytes
    .toString('hex')
    .replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}
