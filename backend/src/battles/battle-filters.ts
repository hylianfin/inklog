import { eq, gte, inArray, isNull, lt, or, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { findKey, type CatalogKind } from '../catalog/catalog.js';
import { battleResults, battles } from '../database/schema.js';

const date = z
  .union([z.iso.datetime({ offset: true }), z.iso.date()])
  .transform((value) => new Date(value));

/**
 * One or more keys, aliases or English names, separated by commas. `none` finds
 * battles where it wasn't recorded, such as the lobby of one logged by hand.
 */
const listOf = (kind: CatalogKind) =>
  z
    .string()
    .max(400)
    .transform((value) =>
      value.split(',').map((item) => findKey(kind, item) ?? item.trim()),
    );

export const battleFiltersSchema = z.object({
  lobby: listOf('lobbies').optional(),
  rule: listOf('rules').optional(),
  stage: listOf('stages').optional(),
  weapon: listOf('weapons').optional(),
  result: z.enum(battleResults).optional(),
  from: date.optional(),
  to: date.optional(),
});
export type BattleFilters = z.infer<typeof battleFiltersSchema>;

export function battleConditions(filters: BattleFilters): SQL[] {
  const { lobby, rule, stage, weapon, result, from, to } = filters;
  return [
    lobby && isOneOf(battles.lobby, lobby),
    rule && isOneOf(battles.rule, rule),
    stage && isOneOf(battles.stage, stage),
    weapon && isOneOf(battles.weapon, weapon),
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
