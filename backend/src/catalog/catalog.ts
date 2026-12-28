import { catalogData } from './catalog.data.js';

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

const normalizeName = (name: string) =>
  name.trim().toLowerCase().replaceAll('’', "'");

const byKey = Object.fromEntries(
  Object.entries(catalogData).map(([kind, items]: [string, CatalogItem[]]) => {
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
    return [kind, index];
  }),
) as Record<CatalogKind, Map<string, CatalogItem>>;

/**
 * The key InkLog stores for `key`. One that isn't in the catalogue is kept as
 * it is: a weapon from a new season shouldn't cost a player their battle.
 */
export function canonicalKey(kind: CatalogKind, key: string): string {
  return byKey[kind].get(key)?.key ?? key;
}

/** The key for a key, an alias or an English name, if the catalogue has it. */
export function findKey(kind: CatalogKind, value: string): string | undefined {
  return byKey[kind].get(normalizeName(value))?.key;
}

export function catalogName(
  kind: CatalogKind,
  key: string | null,
): string | null {
  return key === null ? null : (byKey[kind].get(key)?.name ?? key);
}

const weaponTypes = new Map(
  catalogData.weapons.map((weapon) => [weapon.key, weapon.type]),
);

const kits = new Map(
  catalogData.weapons.map(({ key, sub, special }) => [key, { sub, special }]),
);

/** The names of the sub weapon and the special that come with a weapon. */
export const weaponKit = (key: string) => ({
  sub: kits.get(key)?.sub ?? null,
  special: kits.get(key)?.special ?? null,
});

/** A weapon's class, such as "Shooter". */
export const weaponType = (key: string) => weaponTypes.get(key) ?? null;
