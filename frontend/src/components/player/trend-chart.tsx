"use client"

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

type Week = { week: string; kills: number; deaths: number }

const chartConfig = {
  kills: { label: "Kills", color: "var(--chart-1)" },
  deaths: { label: "Deaths", color: "var(--chart-2)" },
} satisfies ChartConfig

type Series = keyof typeof chartConfig

/** Whole numbers around the data, with a few lines at round steps. */
function scale(data: Week[]) {
  const values = data.flatMap((week) => [week.kills, week.deaths])
  const low = Math.max(0, Math.floor(Math.min(...values) - 0.5))
  const high = Math.ceil(Math.max(...values) + 0.5)
  const step = Math.max(1, Math.ceil((high - low) / 3))
  const lines = [low, low + step, low + 2 * step].filter((line) => line < high)
  return { domain: [low, high], lines }
}

export function TrendChart({ data }: { data: Week[] }) {
  const last = data.length - 1
  const { domain, lines } = scale(data)
  const { kills, deaths } = data[last]
  // Labels of lines that end close together move apart, the higher one up.
  const close = Math.abs(kills - deaths) < (domain[1] - domain[0]) / 4
  const shift = (key: Series) => {
    if (!close) return 0
    return (key === "kills") === kills >= deaths ? -9 : 9
  }

  return (
    <ChartContainer config={chartConfig} className="aspect-370/176 w-full lg:aspect-5/2">
      <LineChart data={data} margin={{ top: 0, right: 57, bottom: 0, left: 0 }}>
        <CartesianGrid
          vertical={false}
          horizontalValues={lines}
          stroke="var(--border)"
        />
        <YAxis hide domain={domain} />
        <XAxis
          dataKey="week"
          axisLine={false}
          tickLine={false}
          interval={0}
          height={24}
          padding={{ left: 9, right: 6 }}
          tick={WeekTick}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(week) => `Week of ${week}`}
              formatter={(value, name) => (
                <TooltipRow name={name as Series} value={Number(value)} />
              )}
            />
          }
        />
        {(["kills", "deaths"] as const).map((key) => (
          <Line
            key={key}
            dataKey={key}
            type="linear"
            stroke={`var(--color-${key})`}
            strokeWidth={2.75}
            strokeLinejoin="round"
            strokeLinecap="round"
            isAnimationActive={false}
            dot={{ r: 4.5, fill: `var(--color-${key})`, stroke: "var(--card)", strokeWidth: 2 }}
            activeDot={{ r: 5.5, stroke: "var(--card)", strokeWidth: 2 }}
            label={({ index, x, y, value }) =>
              index === last ? (
                <EndLabel
                  x={Number(x)}
                  y={Number(y) + shift(key)}
                  value={Number(value)}
                  name={key}
                />
              ) : (
                <></>
              )
            }
          />
        ))}
      </LineChart>
    </ChartContainer>
  )
}

function TooltipRow({ name, value }: { name: Series; value: number }) {
  return (
    <>
      <span
        className="w-1 self-stretch rounded-[2px]"
        style={{ backgroundColor: `var(--color-${name})` }}
      />
      <span className="text-muted-foreground">{chartConfig[name].label}</span>
      <span className="ml-auto font-bold tabular-nums">{value.toFixed(1)}</span>
    </>
  )
}

function WeekTick({
  x,
  y,
  index,
  payload,
}: {
  x: number | string
  y: number | string
  index: number
  payload: { value: string }
}) {
  const first = index === 0
  return (
    <text
      x={first ? 0 : x}
      y={y}
      dy={13}
      textAnchor={first ? "start" : "middle"}
      className="fill-muted-foreground text-[0.75rem]"
    >
      {payload.value}
    </text>
  )
}

function EndLabel({
  x,
  y,
  value,
  name,
}: {
  x: number
  y: number
  value: number
  name: string
}) {
  // "deaths" is too wide to sit beside its value, so it goes on a second line
  // and drops a little to stay clear of the kills label.
  const wrap = name.length > 5
  return (
    <text
      x={x + 12.5}
      y={y + (wrap ? 8 : 2)}
      className="fill-foreground text-[0.785rem] font-bold"
    >
      {value.toFixed(1)}
      <tspan {...(wrap ? { x: x + 12, dy: "1.15em" } : { dx: "0.25em" })}>
        {name}
      </tspan>
    </text>
  )
}
