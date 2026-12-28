import { Card, CardContent, CardTitle } from "@/components/ui/card"
import type { Details, Totals } from "@/lib/api"
import { count, percent, record } from "@/lib/battles"
import { winRange } from "@/lib/win-range"

/** The win rate, how sure it is, and how it's going lately. */
export function WinRateCard({
  totals,
  streaks,
}: {
  totals: Totals
  streaks: Details["streaks"]
}) {
  const range = winRange(totals)
  const rows = [
    {
      label: "Right now",
      value:
        streaks.current > 0 &&
        `${
          streaks.currentResult === "win"
            ? count(streaks.current, "win", "wins")
            : count(streaks.current, "loss", "losses")
        }${streaks.current > 1 ? " in a row" : ""}`,
    },
    {
      label: "Longest winning streak",
      value: streaks.bestWin > 0 && count(streaks.bestWin, "win", "wins"),
    },
    {
      label: "Last 20 battles",
      value:
        streaks.recentWins + streaks.recentLosses > 0 &&
        record({ wins: streaks.recentWins, losses: streaks.recentLosses }),
    },
  ].filter((row) => row.value)

  return (
    <Card>
      <CardContent>
        <CardTitle>Win rate</CardTitle>
        <p className="mt-1 text-7xl font-extrabold tracking-[-0.05em] tabular-nums">
          {percent(totals.winRate)}
        </p>
        {range ? (
          <>
            <p className="mt-1 text-muted-foreground">
              After {count(totals.wins + totals.losses, "result", "results")},
              the real win rate is most likely between {Math.round(range.low)}%
              and {Math.round(range.high)}%.
            </p>
            <div
              aria-hidden="true"
              className="relative mt-5 h-3 overflow-hidden rounded-full bg-muted"
            >
              <span
                className="absolute inset-y-0 rounded-full bg-primary/35"
                style={{
                  left: `${range.low}%`,
                  width: `${range.high - range.low}%`,
                }}
              />
              <span
                className="absolute inset-y-0 w-1 -translate-x-1/2 bg-primary"
                style={{ left: `${totals.winRate}%` }}
              />
            </div>
            <p
              aria-hidden="true"
              className="mt-1 flex justify-between text-xs text-muted-foreground"
            >
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </p>
          </>
        ) : (
          <p className="mt-1 text-muted-foreground">
            No wins or losses to go by yet.
          </p>
        )}
        <dl className="mt-3">
          {rows.map(({ label, value }) => (
            <div
              key={label}
              className="flex justify-between gap-4 border-b py-2 last:border-b-0"
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
