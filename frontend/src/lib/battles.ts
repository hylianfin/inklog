import type { Battle, Totals } from "@/lib/api"

export const modes = [
  "Turf War",
  "Splat Zones",
  "Tower Control",
  "Rainmaker",
  "Clam Blitz",
] as const

export type Mode = (typeof modes)[number]

/** How a battle felt, from 1 to 5. */
export const moodNames = ["Tilted", "Rough", "Okay", "Good", "Great"]

export const battleHref = ({ id }: Pick<Battle, "id">) => `/battle/${id}`

/** A battle logged with only a replay code doesn't say where it was. */
export const placeName = (battle: Pick<Battle, "stage" | "replayCode">) =>
  battle.stage?.name ??
  (battle.replayCode ? `Replay ${battle.replayCode}` : "Unknown stage")

export function resultName(battle: Pick<Battle, "result">) {
  if (battle.result === "win") return "Victory"
  if (isLoss(battle)) return "Defeat"
  return battle.result ? "Draw" : "No result"
}

export const isLoss = (battle: Pick<Battle, "result">) =>
  battle.result === "lose" || battle.result === "exempted_lose"

export function count(n: number, one: string, many: string) {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`
}

/** "7 wins, 5 losses" */
export const record = ({ wins, losses }: Pick<Totals, "wins" | "losses">) =>
  `${count(wins, "win", "wins")}, ${count(losses, "loss", "losses")}`

/** 60.3 shows as "60.3%", 59 as "59%", and nothing as a dash. */
export const percent = (value: number | null) =>
  value === null ? "–" : `${value}%`

/** An average with a fixed number of decimals, or a dash without one. */
export const average = (value: number | null, digits = 1) =>
  value === null ? "–" : value.toFixed(digits)

/** Groups battles or shifts by day, keeping the order they arrive in. */
export function groupByDay<Item>(items: Item[], dayOf: (item: Item) => string) {
  const days = new Map<string, Item[]>()
  for (const item of items) {
    const day = dayOf(item)
    days.set(day, [...(days.get(day) ?? []), item])
  }
  return [...days].map(([name, rows]) => ({ name, rows }))
}
