import type { BattlePlayer, FullBattle } from "@/lib/api"

export type Team = {
  key: BattlePlayer["team"]
  name: string
  players: BattlePlayer[]
  color?: string
  /** The share of the stage it inked, or the points it scored. */
  score?: number
  inked?: number
}

/** Turns the game's "343bc4ff" into a colour for CSS. */
const cssColor = (color?: string) =>
  color ? `#${color.slice(0, 6)}` : undefined

/** The teams of a battle, the one of whoever uploaded it first. */
export function teamsOf(battle: FullBattle): Team[] {
  const { details, players } = battle
  const of = (team: Team["key"]) =>
    players.filter((player) => player.team === team)

  const our: Team = {
    key: "our",
    name: `${battle.player.displayName}’s team`,
    players: of("our"),
    color: cssColor(details.ourTeamColor),
    score: details.ourTeamPercent ?? details.ourTeamCount,
    inked: details.ourTeamInked,
  }
  const their: Team = {
    key: "their",
    name: "Other team",
    players: of("their"),
    color: cssColor(details.theirTeamColor),
    score: details.theirTeamPercent ?? details.theirTeamCount,
    inked: details.theirTeamInked,
  }
  const third: Team = {
    key: "third",
    name: "Third team",
    players: of("third"),
    color: cssColor(details.thirdTeamColor),
    score: details.thirdTeamPercent,
    inked: details.thirdTeamInked,
  }

  return third.players.length > 0 ? [our, their, third] : [our, their]
}

/** Black or white, whichever is easier to read on a colour like "#343bc4". */
export function textOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const part = parseInt(color.slice(start, start + 2), 16) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.179 ? "#000000" : "#ffffff"
}

/** Adds up what a team's players did. Null if none of them have it. */
export function teamTotal(
  { players }: Team,
  stat: "inked" | "kill" | "assist" | "death" | "special"
) {
  const values = players.flatMap((player) => player[stat] ?? [])
  return values.length > 0 ? values.reduce((sum, value) => sum + value) : null
}

/** "1.58". Without any deaths, it counts as one. */
export const killRatio = (kills: number | null, deaths: number | null) =>
  kills === null || deaths === null
    ? null
    : (kills / Math.max(deaths, 1)).toFixed(2)

/** How long a battle took, if that was saved. */
export function battleSeconds({
  playedAt,
  endedAt,
}: Pick<FullBattle, "playedAt" | "endedAt">) {
  if (!endedAt) return null
  const seconds = Math.round((Date.parse(endedAt) - Date.parse(playedAt)) / 1000)
  return seconds > 0 ? seconds : null
}
