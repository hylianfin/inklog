import { Card } from "@/components/ui/card"
import type { Totals } from "@/lib/api"
import { average, count, percent } from "@/lib/battles"

export function StatsCard({
  total,
  lastDay,
  children,
}: {
  total: Totals
  /** Left out for players whose battles only arrive when others upload them. */
  lastDay?: Totals
  /** What to do next, under the win rate. */
  children?: React.ReactNode
}) {
  const stats = [
    { label: "Battles", value: total.battles.toLocaleString("en-US") },
    ...(lastDay
      ? [{ label: "24H Win %", value: percent(lastDay.winRate) }]
      : []),
    { label: "Kill Ratio", value: average(total.killRatio, 2) },
    { label: "Avg Kills", value: average(total.avgKill, 2) },
    { label: "Avg Deaths", value: average(total.avgDeath, 2) },
    { label: "Avg Assists", value: average(total.avgAssist, 2) },
    { label: "Avg Specials", value: average(total.avgSpecial, 2) },
    {
      label: "Avg Inked",
      value:
        total.avgInked === null
          ? "–"
          : `${Math.round(total.avgInked).toLocaleString("en-US")}p`,
    },
  ]

  return (
    <Card
      role="region"
      aria-label="Stats"
      className="gap-5.5 p-5 md:flex-row md:flex-wrap md:items-center md:gap-x-14 md:gap-y-7 md:px-7 md:py-6.5"
    >
      <div className="md:flex-[1_1_300px]">
        <p className="flex items-baseline gap-3">
          <span className="text-7xl font-extrabold tracking-[-0.05em]">
            {total.winRate === null ? "–" : `${Math.round(total.winRate)}%`}
          </span>
          <span className="font-semibold">Win %</span>
        </p>
        <div aria-hidden="true" className="mt-4 flex h-3.5 gap-[3px]">
          <div
            className="rounded-l-[7px] rounded-r-[2px] bg-win"
            style={{ flex: total.wins }}
          />
          <div
            className="rounded-l-[2px] rounded-r-[7px] bg-primary"
            style={{ flex: total.losses }}
          />
        </div>
        <p className="mt-2 flex justify-between text-sm font-semibold">
          <span>{count(total.wins, "win", "wins")}</span>
          <span>{count(total.losses, "loss", "losses")}</span>
        </p>
        {children && <div className="mt-4">{children}</div>}
      </div>

      <dl className="grid grid-cols-3 gap-4 md:flex-[2_1_480px] md:grid-cols-[repeat(auto-fit,minmax(130px,1fr))] md:gap-x-6 md:gap-y-5">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted-foreground">{stat.label}</dt>
            <dd className="text-2xl font-bold tracking-[-0.02em] md:text-3xl">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
