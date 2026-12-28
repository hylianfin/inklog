import { cn } from "cn"

import { TrendChart } from "@/components/player/trend-chart"
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card"
import type { Week } from "@/lib/api"
import { plainDay, thisMonday } from "@/lib/dates"

const SHOWN = 5

const n = (value: number) => value.toFixed(1)

/** "More kills", "Fewer kills" or "As many kills" */
function compare(now: number, before: number, what: string) {
  const change = Number(n(now)) - Number(n(before))
  if (change === 0) return `As many ${what}`
  return `${change > 0 ? "More" : "Fewer"} ${what}`
}

export function TrendCard({
  weeks,
  className,
}: {
  weeks: Week[]
  className?: string
}) {
  const data = weeks
    .flatMap(({ start, avgKill, avgDeath }) =>
      avgKill === null || avgDeath === null
        ? []
        : [{ start, week: plainDay(start), kills: avgKill, deaths: avgDeath }]
    )
    .slice(-SHOWN)
  const first = data[0]
  const before = data[data.length - 2]
  const last = data[data.length - 1]

  if (!before) {
    return (
      <Card className={cn("md:[--card-spacing:--spacing(6)]", className)}>
        <CardContent>
          <CardTitle>Kills and deaths by week</CardTitle>
          <CardDescription className="mt-1.5">
            {last &&
              `${n(last.kills)} kills and ${n(last.deaths)} deaths a battle so far. `}
            The chart starts after a second week of battles.
          </CardDescription>
        </CardContent>
      </Card>
    )
  }

  const kills = compare(last.kills, before.kills, "kills")
  const deaths = compare(last.deaths, before.deaths, "deaths").toLowerCase()
  const level = kills.startsWith("As many") && deaths.startsWith("as many")
  const when =
    last.start === thisMonday() ? "this week" : `in the week of ${last.week}`

  return (
    <Card className={cn("md:[--card-spacing:--spacing(6)]", className)}>
      <CardContent>
        <CardTitle>
          {level ? "Kills and deaths stayed level" : `${kills} and ${deaths}`}{" "}
          {when}
        </CardTitle>
        <CardDescription className="mt-1.5">
          {n(last.kills)} kills and {n(last.deaths)} deaths a battle. In the
          week of {before.week} it was {n(before.kills)} and {n(before.deaths)}.
        </CardDescription>
        <figure className="mt-3.5">
          <TrendChart data={data} />
          <figcaption className="sr-only">
            Average kills went from {n(first.kills)} to {n(last.kills)} and
            average deaths from {n(first.deaths)} to {n(last.deaths)} over{" "}
            {data.length} weeks.
          </figcaption>
        </figure>
      </CardContent>
    </Card>
  )
}
