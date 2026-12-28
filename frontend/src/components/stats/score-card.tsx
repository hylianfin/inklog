import { cn } from "cn"

import { Card, CardContent, CardTitle } from "@/components/ui/card"
import type { BattleScore } from "@/lib/api"
import { average, count } from "@/lib/battles"

const parts = [
  { key: "kills", label: "Kills and assists" },
  { key: "survival", label: "Staying alive" },
  { key: "specials", label: "Specials" },
  { key: "ink", label: "Ink" },
] as const

/** How a player compares to the others in their battles. */
export function ScoreCard({ score }: { score: BattleScore }) {
  return (
    <Card>
      <CardContent>
        <CardTitle>Battle score</CardTitle>
        {score.score === null ? (
          <p className="mt-1.5 text-muted-foreground">
            This needs battles with everyone’s numbers in them, from an uploader
            or stat.ink.
          </p>
        ) : (
          <>
            <p className="mt-1 text-7xl font-extrabold tracking-[-0.05em] tabular-nums">
              {average(score.score, 2)}
            </p>
            <p className="mt-1 text-muted-foreground">
              1.00 is the average of the others in the same battles.{" "}
              {score.battles > 20 &&
                `Over the last 20 it was ${average(score.recentScore, 2)}.`}
            </p>
            <dl className="mt-5 grid gap-3">
              {parts.map(({ key, label }) => (
                <div
                  key={key}
                  className="grid grid-cols-[128px_minmax(0,1fr)_40px] items-center gap-3"
                >
                  <dt className="text-sm">{label}</dt>
                  <dd className="contents">
                    <Difference value={score[key] ?? 1} />
                    <span className="text-right font-bold tabular-nums">
                      {average(score[key], 2)}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-muted-foreground">
              From {count(score.battles, "battle", "battles")} with everyone’s
              numbers.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}

/** A bar that grows from the middle, where the average is. */
function Difference({ value }: { value: number }) {
  // The scale runs from 0 to 2, so the middle is 1.
  const at = Math.min(Math.max(value, 0), 2) * 50
  return (
    <span
      aria-hidden="true"
      className="relative h-3 overflow-hidden rounded-full bg-muted"
    >
      <span
        className={cn("absolute inset-y-0", value >= 1 ? "bg-win" : "bg-primary")}
        style={{ left: `${Math.min(at, 50)}%`, width: `${Math.abs(at - 50)}%` }}
      />
      <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-foreground" />
    </span>
  )
}
