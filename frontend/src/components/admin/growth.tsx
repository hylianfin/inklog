"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { useApi } from "@/hooks/use-api"
import type { AdminDay } from "@/lib/api"
import { count } from "@/lib/battles"
import { plainDay } from "@/lib/dates"

const charts = [
  { key: "players", title: "New players", one: "player", many: "players" },
  { key: "battles", title: "Battles added", one: "battle", many: "battles" },
] as const

const config = {
  players: { label: "New players", color: "var(--primary)" },
  battles: { label: "Battles added", color: "var(--primary)" },
} satisfies ChartConfig

/** What was added on each of the last 30 days. */
export function Growth() {
  const { data: days } = useApi<AdminDay[]>("v1/admin/daily")
  if (!days) return null

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {charts.map(({ key, title, one, many }) => {
        const total = days.reduce((sum, day) => sum + day[key], 0)
        const most = Math.max(1, ...days.map((day) => day[key]))
        return (
          <Card key={key} role="region" aria-label={title}>
            <CardContent>
              <CardTitle>{title}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {count(total, one, many)} in the last 30 days
              </p>
              <ChartContainer config={config} className="mt-4 h-40 w-full">
                <BarChart
                  data={days}
                  accessibilityLayer
                  margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
                  barCategoryGap={2}
                >
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <YAxis
                    domain={[0, most]}
                    ticks={[0, most]}
                    axisLine={false}
                    tickLine={false}
                    // Just as wide as the number on top.
                    width={12 + 8 * most.toLocaleString("en-US").length}
                    tickFormatter={(value: number) =>
                      value.toLocaleString("en-US")
                    }
                  />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    ticks={[days[0].day, days[15].day]}
                    interval={0}
                    tickFormatter={plainDay}
                    textAnchor="start"
                  />
                  <ChartTooltip
                    cursor={{ fill: "var(--secondary)" }}
                    content={
                      <ChartTooltipContent
                        labelFormatter={(day) => plainDay(String(day))}
                        formatter={(value) => (
                          <span className="font-bold tabular-nums">
                            {count(Number(value), one, many)}
                          </span>
                        )}
                      />
                    }
                  />
                  <Bar
                    dataKey={key}
                    fill={`var(--color-${key})`}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
