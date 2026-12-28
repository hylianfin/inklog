import { cn } from "cn"

import { Card } from "@/components/ui/card"
import type { Breakdown } from "@/lib/api"
import { percent } from "@/lib/battles"

/** Below this, a win rate is mostly luck. */
const ENOUGH = 5

const tones = {
  win: "bg-win text-win-foreground",
  primary: "bg-primary text-primary-foreground",
  plain: "",
}

type Highlight = { label: string; tone: keyof typeof tones; item: Breakdown }

/** From the highest win rate to the lowest. */
const ranked = (items: Breakdown[]) =>
  items
    .filter((item) => item.wins + item.losses >= ENOUGH)
    .sort((a, b) => (b.winRate ?? 0) - (a.winRate ?? 0))

export function HighlightCards({
  stages,
  modes,
  isColumn = false,
}: {
  stages: Breakdown[]
  modes: Breakdown[]
  /** Stacked beside something else on wide screens. */
  isColumn?: boolean
}) {
  const bestStages = ranked(stages)
  const bestModes = ranked(modes)
  const highlights: Highlight[] = []

  // With a single stage or mode there's nothing to compare it to.
  if (bestStages.length > 1) {
    const worst = bestStages[bestStages.length - 1]
    highlights.push(
      { label: "Best stage", tone: "win", item: bestStages[0] },
      { label: "Worst stage", tone: "primary", item: worst }
    )
  }
  if (bestModes.length > 1) {
    highlights.push({ label: "Best mode", tone: "plain", item: bestModes[0] })
  }
  if (highlights.length === 0) return null

  return (
    <div
      className={cn(
        "grid gap-3 md:flex md:flex-wrap md:gap-4",
        isColumn && "lg:w-95 lg:flex-none lg:flex-col"
      )}
    >
      {highlights.map(({ label, tone, item }) => (
        <Card
          key={label}
          className={cn(
            // Phones use a compact row with the number on the right.
            "grid grid-cols-[1fr_auto] items-center gap-x-4 px-5 py-4 md:flex md:flex-[1_1_220px] md:items-stretch md:py-4.5",
            isColumn && "lg:flex-auto",
            tones[tone]
          )}
        >
          <p className="text-[0.9375rem] font-semibold">{label}</p>
          <p className="col-start-2 row-span-2 row-start-1 text-4xl leading-[1.1] font-extrabold tracking-[-0.03em] md:mt-3.5">
            {percent(item.winRate)}
          </p>
          <p className="font-bold">{item.name}</p>
        </Card>
      ))}
    </div>
  )
}
