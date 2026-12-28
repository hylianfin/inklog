import type { BattlePlayer, NewBattlePlayer } from '../database/schema.js';

type Gears = NonNullable<BattlePlayer['gears']>;

/**
 * The gear of a saved player, with the names that a later upload of the same
 * battle has. stat.ink doesn't keep them, so battles from there come without.
 * Null if there's nothing to add.
 */
export function gearsWithNames(
  saved: Pick<BattlePlayer, 'gears'>,
  sent: Pick<NewBattlePlayer, 'gears'>,
): Gears | null {
  let changed = false;
  const gears: Gears = { ...saved.gears };
  for (const type of ['headgear', 'clothing', 'shoes'] as const) {
    const gear = sent.gears?.[type];
    if (gear?.name && !gears[type]?.name) {
      gears[type] = { ...(gears[type] ?? gear), name: gear.name };
      changed = true;
    }
  }
  return changed ? gears : null;
}

/** What tells the players of one battle apart. */
export const playerKey = ({
  team,
  name,
  number,
}: Pick<NewBattlePlayer, 'team' | 'name' | 'number'>) =>
  name ? `${team} ${name}#${number ?? ''}` : null;
