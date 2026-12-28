/** How a weapon does across all of Inklog. */
export type WeaponMeta = {
  key: string
  name: string
  type: string | null
  uses: number
  winRate: number
  /** Share of all picks, in percent. */
  usage: number
}

/** Below this, a win rate is mostly luck. */
const ENOUGH = 20

export function rankWeapons(weapons: WeaponMeta[], by: "winRate" | "usage") {
  return [...weapons].sort((a, b) =>
    by === "usage"
      ? b.usage - a.usage
      : // Weapons without enough battles go below the ones with.
        Number(b.uses >= ENOUGH) - Number(a.uses >= ENOUGH) ||
        b.winRate - a.winRate ||
        b.uses - a.uses
  )
}
