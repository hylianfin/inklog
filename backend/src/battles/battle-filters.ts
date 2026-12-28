import { eq, gte, inArray, isNull, lt, or, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import {
  type CatalogKind,
  CURRENT_GAME,
  findKey,
  games,
} from '../catalog/catalog.js';
import { battleResults, battles } from '../database/schema.js';

const date = z
  .union([z.iso.datetime({ offset: true }), z.iso.date()])
  .transform((value) => new Date(value));

/**
 * One or more keys, aliases or English names, separated by commas. `none` finds
 * battles where it wasn't recorded, such as the lobby of one logged by hand.
 */
const list = z
  .string()
  .max(400)
  .transform((value) => value.split(',').map((item) => item.trim()));

export const battleFiltersSchema = z.object({
  /** Without one, battles of every game. Names are then Splatoon 3's. */
  game: z.enum(games).optional(),
  lobby: list.optional(),
  rule: list.optional(),
  stage: list.optional(),
  weapon: list.optional(),
  result: z.enum(battleResults).optional(),
  from: date.optional(),
  to: date.optional(),
});
export type BattleFilters = z.infer<typeof battleFiltersSchema>;

/** Statistics are about one game: an average over several means nothing. */
export const statsFiltersSchema = battleFiltersSchema.extend({
  game: z.enum(games).default(CURRENT_GAME),
});
export type StatsFilters = z.infer<typeof statsFiltersSchema>;

export function battleConditions(filters: BattleFilters): SQL[] {
  const { game, lobby, rule, stage, weapon, result, from, to } = filters;
  const keysOf = (kind: CatalogKind, items: string[]) =>
    items.map((item) => findKey(kind, item, game) ?? item);
  return [
    game && eq(battles.game, game),
    lobby && isOneOf(battles.lobby, keysOf('lobbies', lobby)),
    rule && isOneOf(battles.rule, keysOf('rules', rule)),
    stage && isOneOf(battles.stage, keysOf('stages', stage)),
    weapon && isOneOf(battles.weapon, keysOf('weapons', weapon)),
    result && eq(battles.result, result),
    from && gte(battles.playedAt, from),
    to && lt(battles.playedAt, to),
  ].filter((condition) => typeof condition === 'object');
}

function isOneOf(
  column: (typeof battles)['lobby' | 'rule' | 'stage' | 'weapon'],
  keys: string[],
) {
  const known = keys.filter((key) => key !== 'none');
  return or(
    known.length > 0 ? inArray(column, known) : undefined,
    known.length < keys.length ? isNull(column) : undefined,
  );
}

export const battleListSchema = battleFiltersSchema.extend({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  /** `nextCursor` of the previous page. */
  cursor: z
    .string()
    .regex(/^\d{1,15}_[0-9a-f-]{36}$/)
    .optional(),
});
export type BattleListQuery = z.infer<typeof battleListSchema>;
