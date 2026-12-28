import { catalogData } from './catalog.data.js';
import { olderStagesAndWeapons } from './older-games.data.js';

/** The games InkLog keeps battles of, named as in the web app's addresses. */
export const games = ['splatoon', 'splatoon-2', 'splatoon-3'] as const;
export type Game = (typeof games)[number];
export const CURRENT_GAME = 'splatoon-3' satisfies Game;

export interface CatalogItem {
  key: string;
  name: string;
  /** Other keys uploaders use for the same thing, such as `turf_war`. */
  aliases?: string[];
}

export interface CatalogWeapon extends CatalogItem {
  type?: string;
  sub?: string;
  special?: string;
}

export interface CatalogData {
  lobbies: CatalogItem[];
  rules: CatalogItem[];
  stages: CatalogItem[];
  weapons: CatalogWeapon[];
  ranks: CatalogItem[];
  abilities: CatalogItem[];
}

export type CatalogKind = keyof CatalogData;

/** The modes that were in every game have the same keys and names in each. */
const rulesOf = (...keys: string[]) =>
  catalogData.rules.filter(({ key }) => keys.includes(key));

const ranksOf = (...keys: string[]) =>
  keys.map((key) => ({ key, name: key.toUpperCase() }));
const cToSPlus = 'c- c c+ b- b b+ a- a a+ s s+'.split(' ');

/**
 * The keys and names of each game. They can't share a list: the same weapon came
 * with another special, and the same key can be another stage.
 *
 * stat.ink spreads where an older battle was played over a lobby and a mode, so
 * the lobbies are InkLog's own. See `lobbyOf` in older-battle-input.ts.
 */
export const catalogs: Record<Game, CatalogData> = {
  splatoon: {
    ...olderStagesAndWeapons.splatoon,
    lobbies: [
      { key: 'regular', name: 'Regular Battle' },
      { key: 'ranked', name: 'Ranked Battle' },
      { key: 'squad_2', name: 'Squad Battle (2 Players)' },
      { key: 'squad_3', name: 'Squad Battle (3 Players)' },
      { key: 'squad_4', name: 'Squad Battle (4 Players)' },
      { key: 'splatfest', name: 'Splatfest' },
      { key: 'private', name: 'Private Battle' },
    ],
    rules: rulesOf('nawabari', 'area', 'yagura', 'hoko'),
    ranks: ranksOf(...cToSPlus),
    abilities: [],
  },
  'splatoon-2': {
    ...olderStagesAndWeapons['splatoon-2'],
    lobbies: [
      { key: 'regular', name: 'Regular Battle' },
      { key: 'ranked', name: 'Ranked Battle' },
      { key: 'league_pair', name: 'League Battle (Pair)' },
      { key: 'league_team', name: 'League Battle (Team)' },
      { key: 'splatfest_normal', name: 'Splatfest (Normal)' },
      { key: 'splatfest_pro', name: 'Splatfest (Pro)' },
      { key: 'splatfest_team', name: 'Splatfest (Team)' },
      { key: 'private', name: 'Private Battle' },
    ],
    rules: rulesOf('nawabari', 'area', 'yagura', 'hoko', 'asari'),
    ranks: ranksOf(...cToSPlus, 'x'),
    abilities: [],
  },
  'splatoon-3': catalogData,
};

const normalizeName = (name: string) =>
  name.trim().toLowerCase().replaceAll('’', "'");

function indexOf(items: CatalogItem[]) {
  const index = new Map<string, CatalogItem>();
  for (const item of items) {
    index.set(normalizeName(item.name), item);
  }
  for (const item of items) {
    for (const alias of item.aliases ?? []) {
      index.set(alias, item);
    }
  }
  // Last, so that a key always wins over another item's alias.
  for (const item of items) {
    index.set(item.key, item);
  }
  return index;
}

const byKey = Object.fromEntries(
  games.map((game) => [
    game,
    Object.fromEntries(
      Object.entries(catalogs[game]).map(
        ([kind, items]: [string, CatalogItem[]]) => [kind, indexOf(items)],
      ),
    ),
  ]),
) as Record<Game, Record<CatalogKind, Map<string, CatalogItem>>>;

/**
 * The key InkLog stores for `key`. One that isn't in the catalogue is kept as
 * it is: a weapon from a new season shouldn't cost a player their battle.
 */
export function canonicalKey(
  kind: CatalogKind,
  key: string,
  game: Game = CURRENT_GAME,
): string {
  return byKey[game][kind].get(key)?.key ?? key;
}

/** The key for a key, an alias or an English name, if the catalogue has it. */
export function findKey(
  kind: CatalogKind,
  value: string,
  game: Game = CURRENT_GAME,
): string | undefined {
  return byKey[game][kind].get(normalizeName(value))?.key;
}

export function catalogName(
  kind: CatalogKind,
  key: string | null,
  game: Game = CURRENT_GAME,
): string | null {
  return key === null ? null : (byKey[game][kind].get(key)?.name ?? key);
}

const weaponOf = (key: string, game: Game): CatalogWeapon | undefined =>
  byKey[game].weapons.get(key);

/** The names of the sub weapon and the special that come with a weapon. */
export const weaponKit = (key: string, game: Game = CURRENT_GAME) => ({
  sub: weaponOf(key, game)?.sub ?? null,
  special: weaponOf(key, game)?.special ?? null,
});

/** A weapon's class, such as "Shooter". */
export const weaponType = (key: string, game: Game = CURRENT_GAME) =>
  weaponOf(key, game)?.type ?? null;
