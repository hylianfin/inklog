import type { Mode } from "@/lib/battles"

export type Category = {
  slug: string
  name: string
  modes: readonly Mode[]
  /** Where its battles are played, when the modes alone don't tell. */
  lobbies?: readonly string[]
}

const turfWar: Category = {
  slug: "turf-war",
  name: "Turf War",
  modes: ["Turf War"],
}

// The other modes were called Ranked until Splatoon 3 renamed them Anarchy.
// Splatoon 3 also plays them in X Battles, so there the lobby decides. Battles
// logged by hand have none, and count as Anarchy.
export const games = [
  {
    slug: "splatoon",
    name: "Splatoon",
    categories: [
      turfWar,
      {
        slug: "ranked",
        name: "Ranked",
        modes: ["Splat Zones", "Tower Control", "Rainmaker"],
      },
    ],
  },
  {
    slug: "splatoon-2",
    name: "Splatoon 2",
    categories: [
      turfWar,
      {
        slug: "ranked",
        name: "Ranked",
        modes: ["Splat Zones", "Tower Control", "Rainmaker", "Clam Blitz"],
      },
    ],
  },
  {
    slug: "splatoon-3",
    name: "Splatoon 3",
    categories: [
      turfWar,
      {
        slug: "anarchy",
        name: "Anarchy",
        modes: ["Splat Zones", "Tower Control", "Rainmaker", "Clam Blitz"],
        lobbies: ["bankara_challenge", "bankara_open", "none"],
      },
      {
        slug: "x-battle",
        name: "X Battle",
        modes: ["Splat Zones", "Tower Control", "Rainmaker", "Clam Blitz"],
        lobbies: ["xmatch"],
      },
    ],
  },
] as const satisfies readonly {
  slug: string
  name: string
  categories: readonly Category[]
}[]

export type GameSlug = (typeof games)[number]["slug"]

export function findGame(slug: string) {
  return games.find((game) => game.slug === slug)
}

export function findCategory(game: string, category: string) {
  const categories: readonly Category[] = findGame(game)?.categories ?? []
  return categories.find((item) => item.slug === category)
}

/** The current game's battles are the main Battles page. */
export function battlesHref(game: GameSlug, category?: string) {
  if (category) return `/battles/${game}/${category}`
  return game === "splatoon-3" ? "/battles" : `/battles/${game}`
}

/** The links to a game's battles, for the menus. */
export function battleLinks(game: (typeof games)[number]) {
  return [
    { label: "All battles", href: battlesHref(game.slug) },
    ...game.categories.map((category) => ({
      label: category.name,
      href: battlesHref(game.slug, category.slug),
    })),
  ]
}

/** What to ask the server for to get the battles of a category. */
export function categoryFilter(category: Category) {
  const query = new URLSearchParams({ rule: category.modes.join() })
  if (category.lobbies) query.set("lobby", category.lobbies.join())
  return query
}
