import { type Mode, modes as allModes } from "@/lib/battles"

export type Category = {
  /** The game it belongs to: "Turf War" is in every one. */
  game: string
  slug: string
  name: string
  modes: readonly Mode[]
  /** Where its battles are played, when the modes alone don't tell. */
  lobbies?: readonly string[]
}

const turfWar = {
  slug: "turf-war",
  name: "Turf War",
  modes: ["Turf War"],
} as const

const rankedModes = ["Splat Zones", "Tower Control", "Rainmaker"] as const

// The other modes were called Ranked until Splatoon 3 renamed them Anarchy.
// Splatoon 3 also plays them in X Battles, so there the lobby decides. Battles
// logged by hand have none, and count as Anarchy.
export const games = [
  {
    slug: "splatoon",
    name: "Splatoon",
    modes: ["Turf War", ...rankedModes],
    categories: [
      { game: "splatoon", ...turfWar },
      {
        game: "splatoon",
        slug: "ranked",
        name: "Ranked",
        modes: rankedModes,
      },
    ],
  },
  {
    slug: "splatoon-2",
    name: "Splatoon 2",
    modes: allModes,
    categories: [
      { game: "splatoon-2", ...turfWar },
      {
        game: "splatoon-2",
        slug: "ranked",
        name: "Ranked",
        modes: [...rankedModes, "Clam Blitz"],
      },
    ],
  },
  {
    slug: "splatoon-3",
    name: "Splatoon 3",
    modes: allModes,
    categories: [
      { game: "splatoon-3", ...turfWar },
      {
        game: "splatoon-3",
        slug: "anarchy",
        name: "Anarchy",
        modes: [...rankedModes, "Clam Blitz"],
        lobbies: ["bankara_challenge", "bankara_open", "none"],
      },
      {
        game: "splatoon-3",
        slug: "x-battle",
        name: "X Battle",
        modes: [...rankedModes, "Clam Blitz"],
        lobbies: ["xmatch"],
      },
    ],
  },
] as const satisfies readonly {
  slug: string
  name: string
  modes: readonly Mode[]
  categories: readonly Category[]
}[]

export type GameSlug = (typeof games)[number]["slug"]

/** The one people play now, and what everything shows without a choice. */
export const CURRENT_GAME = "splatoon-3" satisfies GameSlug

export const gameOptions = games.map(({ slug, name }) => ({
  value: slug,
  label: name,
}))

export const modesOf = (game: GameSlug): readonly Mode[] =>
  findGame(game)?.modes ?? allModes

/** The game to show someone's statistics of: the newest they have battles in. */
export const mainGame = (battlesByGame: Partial<Record<GameSlug, number>>) =>
  games.findLast(({ slug }) => battlesByGame[slug])?.slug ?? CURRENT_GAME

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
  return game === CURRENT_GAME ? "/battles" : `/battles/${game}`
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
  const query = new URLSearchParams({
    game: category.game,
    rule: category.modes.join(),
  })
  if (category.lobbies) query.set("lobby", category.lobbies.join())
  return query
}
