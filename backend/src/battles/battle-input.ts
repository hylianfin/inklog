import { z } from 'zod';
import { canonicalKey, type CatalogKind } from '../catalog/catalog.js';
import {
  battleResults,
  type BattleDetails,
  type NewBattle,
  type NewBattlePlayer,
} from '../database/schema.js';

export interface ParsedBattle {
  battle: Omit<NewBattle, 'id' | 'userId' | 'source'>;
  players: Omit<NewBattlePlayer, 'id' | 'battleId'>[];
}

/**
 * Reads a battle in stat.ink's Splatoon 3 format. stat.ink has two shapes of it
 * and this accepts both:
 *
 * - what uploaders send: `"rule": "area"`, `"knockout": "yes"`, times in seconds;
 * - what its exports contain: `"rule": {"key": "area", …}`, `"knockout": true`,
 *   `"start_at": {"time": …}`, and `our_team_members` for `our_team_players`.
 *
 * InkLog's own fields come in an optional `inklog` object.
 */

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Leaves out empty fields, so that every field below is present or absent. */
export const withoutBlanks = (value: unknown) =>
  isRecord(value)
    ? Object.fromEntries(
        Object.entries(value).filter(
          ([, field]) => field !== null && field !== undefined && field !== '',
        ),
      )
    : value;

/** s3s sends the game's own ids, as numbers: `"stage": 1`. */
export const key = z
  .union([z.string(), z.number(), z.object({ key: z.string() })])
  .transform((value) => (typeof value === 'object' ? value.key : String(value)))
  .pipe(
    z
      .string()
      .toLowerCase()
      .regex(/^[a-z0-9_+-]{1,64}$/, 'not a valid key'),
  );
const catalogKey = (kind: CatalogKind) =>
  key.transform((value) => canonicalKey(kind, value));

export const number = z.union([
  z.number(),
  z
    .string()
    .regex(/^-?\d+(\.\d+)?$/)
    .transform(Number),
]);
export const integer = (min: number, max: number) =>
  number.pipe(z.number().int().min(min).max(max));
export const count = integer(0, 99);
export const points = integer(0, 1_000_000);

export const flag = z
  .union([z.boolean(), z.enum(['yes', 'no', 'true', 'false'])])
  .transform((value) => value === true || value === 'yes' || value === 'true');

export const text = (max: number) =>
  z.string().transform((s) => s.slice(0, max));

const DAY = 24 * 60 * 60 * 1000;
/** A time since `start`, when `game` could first be played. */
export const timeSince = (start: number, game: string) =>
  z
    .union([number, z.object({ time: number })])
    .transform(
      (value) => (typeof value === 'number' ? value : value.time) * 1000,
    )
    .refine(
      (ms) => ms >= start && ms <= Date.now() + DAY,
      `not a time when ${game} could be played`,
    )
    .transform((ms) => new Date(ms));
export const time = timeSince(Date.UTC(2022, 7, 1), 'Splatoon 3');

/** For fields that are only displayed: one InkLog can't read is left out. */
export const lenient = <T extends z.ZodType>(schema: T) =>
  schema.optional().catch(undefined);
const label = z
  .union([z.string(), z.object({ name: z.string() })])
  .transform((value) => (typeof value === 'string' ? value : value.name))
  .pipe(text(64));
const eventId = z
  .union([z.string(), z.object({ id: z.string() })])
  .transform((value) => (typeof value === 'string' ? value : value.id))
  .pipe(z.string().max(128));
export const color = z.string().regex(/^[0-9a-f]{6}([0-9a-f]{2})?$/i);
export const power = number.pipe(z.number().min(0).max(9999.9));
export const percent = number.pipe(z.number().min(0).max(100));
export const amount = integer(-100_000_000, 100_000_000);

const gear = z.preprocess(
  withoutBlanks,
  z.object({
    /** Not in stat.ink's format. */
    name: lenient(text(64)),
    primary_ability: catalogKey('abilities').optional(),
    secondary_abilities: z
      .array(catalogKey('abilities').nullable())
      .max(3)
      .default([]),
  }),
);

const player = z.preprocess(
  withoutBlanks,
  z.object({
    me: flag.default(false),
    rank_in_team: integer(1, 4).optional(),
    name: text(32).optional(),
    number: lenient(
      z
        .union([z.string(), z.number()])
        .transform(String)
        .pipe(z.string().regex(/^[0-9a-zA-Z]{1,32}$/)),
    ),
    splashtag_title: lenient(text(128)),
    weapon: catalogKey('weapons').optional(),
    kill: count.optional(),
    assist: count.optional(),
    kill_or_assist: count.optional(),
    death: count.optional(),
    special: count.optional(),
    signal: count.optional(),
    inked: points.optional(),
    disconnected: flag.default(false),
    crown: lenient(flag),
    crown_type: lenient(key),
    species: lenient(key),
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
  }),
);
type PlayerInput = z.output<typeof player>;
const team = z.array(player).max(4).default([]);

/** What InkLog records on top of stat.ink's format. */
export const extrasSchema = z.object({
  mood: integer(1, 5).optional(),
  tags: z
    .array(z.string().trim().toLowerCase().min(1).max(24))
    .max(10)
    .optional(),
  replay_code: z
    .string()
    .toUpperCase()
    .regex(/^R[0-9A-Z]{3}(-?[0-9A-Z]{4}){3}$/, 'not a replay code')
    .transform((code) => code.replaceAll('-', '').match(/.{4}/g)!.join('-'))
    .optional(),
  party_size: integer(1, 4).optional(),
});

const battle = z.object({
  uuid: z.uuid().toLowerCase().optional(),
  lobby: catalogKey('lobbies').optional(),
  rule: catalogKey('rules').optional(),
  stage: catalogKey('stages').optional(),
  weapon: catalogKey('weapons').optional(),
  result: z.enum(battleResults).optional(),
  knockout: flag.optional(),
  rank_in_team: integer(1, 4).optional(),
  kill: count.optional(),
  assist: count.optional(),
  kill_or_assist: count.optional(),
  death: count.optional(),
  special: count.optional(),
  signal: count.optional(),
  inked: points.optional(),
  medals: lenient(z.array(label).transform((medals) => medals.slice(0, 3))),
  rank_after: catalogKey('ranks').optional(),
  x_power_before: power.optional(),
  x_power_after: power.optional(),

  our_team_inked: lenient(points),
  their_team_inked: lenient(points),
  third_team_inked: lenient(points),
  our_team_percent: lenient(percent),
  their_team_percent: lenient(percent),
  third_team_percent: lenient(percent),
  our_team_count: lenient(integer(0, 100)),
  their_team_count: lenient(integer(0, 100)),
  our_team_color: lenient(color),
  their_team_color: lenient(color),
  third_team_color: lenient(color),
  our_team_role: lenient(key),
  their_team_role: lenient(key),
  third_team_role: lenient(key),
  our_team_theme: lenient(label),
  their_team_theme: lenient(label),
  third_team_theme: lenient(label),
  level_before: lenient(amount),
  level_after: lenient(amount),
  rank_before: lenient(catalogKey('ranks')),
  rank_before_s_plus: lenient(amount),
  rank_before_exp: lenient(amount),
  rank_after_s_plus: lenient(amount),
  rank_after_exp: lenient(amount),
  rank_exp_change: lenient(amount),
  rank_up_battle: lenient(flag),
  challenge_win: lenient(integer(0, 5)),
  challenge_lose: lenient(integer(0, 3)),
  bankara_power_before: lenient(power),
  bankara_power_after: lenient(power),
  series_weapon_power_before: lenient(power),
  series_weapon_power_after: lenient(power),
  fest_power: lenient(power),
  fest_dragon: lenient(key),
  conch_clash: lenient(key),
  clout_before: lenient(amount),
  clout_after: lenient(amount),
  clout_change: lenient(amount),
  event: lenient(eventId),
  /** Not in stat.ink's format. */
  event_name: lenient(text(64)),
  event_power: lenient(power),
  cash_before: lenient(amount),
  cash_after: lenient(amount),

  our_team_players: team,
  their_team_players: team,
  third_team_players: team,

  note: lenient(text(2000)),
  // `false` in an export that wasn't made by the battle's owner.
  private_note: lenient(text(2000)),
  link_url: lenient(z.url({ protocol: /^https?$/ }).max(2000)),
  agent: lenient(text(64)),
  agent_version: lenient(text(255)),
  // How exports write the two fields above.
  user_agent: lenient(
    z.object({ name: z.string(), version: z.string().nullish() }),
  ),
  start_at: time.optional(),
  end_at: time.optional(),
  created_at: lenient(time),

  inklog: z.preprocess(withoutBlanks, extrasSchema).optional(),
});

export const battleInputSchema = z
  .preprocess((value) => {
    if (!isRecord(value)) {
      return value;
    }
    const input = withoutBlanks(value) as Record<string, unknown>;
    for (const side of ['our', 'their', 'third']) {
      input[`${side}_team_players`] ??= input[`${side}_team_members`];
    }
    return input;
  }, battle)
  .refine((input) => input.lobby || input.rule, {
    // Without this, a Salmon Run shift would pass for an empty battle.
    error: 'a battle needs a lobby or a rule',
    path: ['rule'],
  })
  .transform(toParsedBattle);

function toParsedBattle(input: z.output<typeof battle>): ParsedBattle {
  // The player's own numbers are sent twice. Take either copy.
  const me = input.our_team_players.find((candidate) => candidate.me);
  const details: BattleDetails = {
    ourTeamInked: input.our_team_inked,
    theirTeamInked: input.their_team_inked,
    thirdTeamInked: input.third_team_inked,
    ourTeamPercent: input.our_team_percent,
    theirTeamPercent: input.their_team_percent,
    thirdTeamPercent: input.third_team_percent,
    ourTeamCount: input.our_team_count,
    theirTeamCount: input.their_team_count,
    ourTeamColor: input.our_team_color,
    theirTeamColor: input.their_team_color,
    thirdTeamColor: input.third_team_color,
    ourTeamRole: input.our_team_role,
    theirTeamRole: input.their_team_role,
    thirdTeamRole: input.third_team_role,
    ourTeamTheme: input.our_team_theme,
    theirTeamTheme: input.their_team_theme,
    thirdTeamTheme: input.third_team_theme,
    levelBefore: input.level_before,
    levelAfter: input.level_after,
    rankBefore: input.rank_before,
    rankBeforeSPlus: input.rank_before_s_plus,
    rankBeforeExp: input.rank_before_exp,
    rankAfterSPlus: input.rank_after_s_plus,
    rankAfterExp: input.rank_after_exp,
    rankExpChange: input.rank_exp_change,
    rankUpBattle: input.rank_up_battle,
    challengeWin: input.challenge_win,
    challengeLose: input.challenge_lose,
    bankaraPowerBefore: input.bankara_power_before,
    bankaraPowerAfter: input.bankara_power_after,
    seriesWeaponPowerBefore: input.series_weapon_power_before,
    seriesWeaponPowerAfter: input.series_weapon_power_after,
    festPower: input.fest_power,
    festDragon: input.fest_dragon,
    conchClash: input.conch_clash,
    cloutBefore: input.clout_before,
    cloutAfter: input.clout_after,
    cloutChange: input.clout_change,
    event: input.event,
    eventName: input.event_name,
    eventPower: input.event_power,
    cashBefore: input.cash_before,
    cashAfter: input.cash_after,
  };
  return {
    battle: {
      clientUuid: input.uuid,
      lobby: input.lobby,
      rule: input.rule,
      stage: input.stage,
      weapon: input.weapon ?? me?.weapon,
      result: input.result,
      knockout: input.knockout,
      rankInTeam: input.rank_in_team ?? me?.rank_in_team,
      kill: input.kill ?? me?.kill,
      assist: input.assist ?? me?.assist,
      killOrAssist: input.kill_or_assist ?? me?.kill_or_assist,
      death: input.death ?? me?.death,
      special: input.special ?? me?.special,
      signal: input.signal ?? me?.signal,
      inked: input.inked ?? me?.inked,
      medals: input.medals,
      rankAfter: input.rank_after,
      xPowerBefore: input.x_power_before,
      xPowerAfter: input.x_power_after,
      details,
      note: input.note,
      privateNote: input.private_note,
      linkUrl: input.link_url,
      agent: input.agent ?? input.user_agent?.name.slice(0, 64),
      agentVersion:
        input.agent_version ?? input.user_agent?.version?.slice(0, 255),
      mood: input.inklog?.mood,
      tags: input.inklog?.tags,
      replayCode: input.inklog?.replay_code,
      partySize: input.inklog?.party_size,
      playedAt:
        input.start_at ?? input.end_at ?? input.created_at ?? new Date(),
      endedAt: input.end_at,
    },
    players: [
      ...input.our_team_players.map((p) => toPlayer(p, 'our')),
      ...input.their_team_players.map((p) => toPlayer(p, 'their')),
      ...input.third_team_players.map((p) => toPlayer(p, 'third')),
    ],
  };
}

function toPlayer(
  input: PlayerInput,
  side: NewBattlePlayer['team'],
): ParsedBattle['players'][number] {
  const toGear = (value: z.output<typeof gear> | undefined) =>
    value && {
      name: value.name,
      primary: value.primary_ability,
      secondary: value.secondary_abilities,
    };
  return {
    team: side,
    isMe: side === 'our' && input.me,
    rankInTeam: input.rank_in_team,
    name: input.name,
    number: input.number,
    splashtagTitle: input.splashtag_title,
    weapon: input.weapon,
    kill: input.kill,
    assist: input.assist,
    killOrAssist: input.kill_or_assist,
    death: input.death,
    special: input.special,
    signal: input.signal,
    inked: input.inked,
    disconnected: input.disconnected,
    crown: input.crown_type ?? (input.crown ? 'x' : undefined),
    species: input.species,
    gears: input.gears && {
      headgear: toGear(input.gears.headgear),
      clothing: toGear(input.gears.clothing),
      shoes: toGear(input.gears.shoes),
    },
  };
}
