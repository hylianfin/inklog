import type { Battle } from "@/lib/api"
import { cssColor, type Team } from "@/lib/battle-teams"
import { isLoss } from "@/lib/battles"

/** One team's part of the score. */
export type Side = {
  key: Team["key"]
  /** What it reached: a share of the stage, or a count up to 100. */
  value: number
  color: string
}

export type BattleOutcome =
  /** The game doesn't say how far the other team got. */
  | { kind: "knockout"; by: "our" | "their"; color: string; other: string }
  | { kind: "turf" | "count"; sides: Side[] }

type Decided = Pick<Battle, "result" | "knockout" | "details">

/** For battles that don't say which ink was used: Inklog's own colours. */
const ink = { our: "#d6ff1c", their: "#6a1ee6", third: "#ff7a1c" }

/** How a battle was decided, or null if that wasn't saved. */
export function outcomeOf(battle: Decided): BattleOutcome | null {
  const { details = {}, knockout, result } = battle
  const our = cssColor(details.ourTeamColor)
  const their = cssColor(details.theirTeamColor)
  const colors = {
    ...ink,
    ...(our && their && { our, their }),
    third: cssColor(details.thirdTeamColor) ?? ink.third,
  }

  if (knockout && (result === "win" || isLoss({ result }))) {
    return result === "win"
      ? { kind: "knockout", by: "our", color: colors.our, other: colors.their }
      : {
          kind: "knockout",
          by: "their",
          color: colors.their,
          other: colors.our,
        }
  }

  const sidesOf = (values: Record<Side["key"], number | undefined>) =>
    (["our", "their", "third"] as const).flatMap((key) => {
      const value = values[key]
      return value === undefined ? [] : [{ key, value, color: colors[key] }]
    })
  const shares = sidesOf({
    our: details.ourTeamPercent,
    their: details.theirTeamPercent,
    third: details.thirdTeamPercent,
  })
  if (shares.length > 1) return { kind: "turf", sides: shares }

  const counts = sidesOf({
    our: details.ourTeamCount,
    their: details.theirTeamCount,
    third: undefined,
  })
  return counts.length > 1 ? { kind: "count", sides: counts } : null
}

/** "57.3%" or "12 left". The game counts down from 100. */
export const sideText = (kind: "turf" | "count", { value }: Side) =>
  kind === "turf" ? `${value.toFixed(1)}%` : `${100 - value} left`

/** What a battle is painted on, and the same colour further down. */
export type Ground = { color: string; deep: string }

const grounds = {
  regular: { color: "#1f5a36", deep: "#154d2d" },
  anarchy: { color: "#8a3115", deep: "#6b210c" },
  x: { color: "#0a5f4f", deep: "#075244" },
  challenge: { color: "#8c1f58", deep: "#6f1644" },
  splatfest: { color: "#43349f", deep: "#33268a" },
  other: { color: "#4a4560", deep: "#38344b" },
} satisfies Record<string, Ground>

/** The ground tells where a battle was played. */
export function groundOf({
  lobby,
  rule,
}: Pick<Battle, "lobby" | "rule">): Ground {
  if (!lobby) {
    // Logged by hand. Those count as Anarchy, unless it was Turf War.
    if (!rule) return grounds.other
    return rule.key === "nawabari" ? grounds.regular : grounds.anarchy
  }
  if (lobby.key === "regular") return grounds.regular
  if (lobby.key === "xmatch") return grounds.x
  if (lobby.key === "event") return grounds.challenge
  if (lobby.key.startsWith("bankara")) return grounds.anarchy
  if (lobby.key.startsWith("splatfest")) return grounds.splatfest
  return grounds.other
}
