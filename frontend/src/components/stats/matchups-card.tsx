import { GameIcon } from "@/components/game-icon"
import { WinBar } from "@/components/stats/win-bar"
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card"
import type { Matchup } from "@/lib/api"
import { winRange } from "@/lib/win-range"

const SHOWN = 5

/** The weapons on the other team that go best and worst. */
export function MatchupsCard({ matchups }: { matchups: Matchup[] }) {
  if (matchups.length < 2) return null

  // By the careful end of the range, so that a few lucky battles don't win.
  const ranged = matchups.map((matchup) => ({
    ...matchup,
    ...winRange(matchup)!,
  }))
  const shown = Math.min(SHOWN, Math.floor(matchups.length / 2))
  const lists = [
    {
      title: "Easiest weapons to face",
      items: ranged.toSorted((a, b) => b.low - a.low).slice(0, shown),
    },
    {
      title: "Hardest weapons to face",
      items: ranged.toSorted((a, b) => a.high - b.high).slice(0, shown),
    },
  ]

  return (
    <div className="grid gap-3 md:gap-4 lg:grid-cols-2">
      {lists.map(({ title, items }) => (
        <Card key={title}>
          <CardContent>
            <CardTitle>{title}</CardTitle>
            <CardDescription>
              Won when one was on the other team, in 5 battles or more.
            </CardDescription>
            <ul className="mt-4 grid gap-4">
              {items.map(({ key, name, battles, winRate }) => (
                <WinBar
                  key={key}
                  label={
                    <span className="inline-flex items-center gap-2 align-middle">
                      <GameIcon kind="weapons" name={key} />
                      {name}
                    </span>
                  }
                  battles={battles}
                  winRate={winRate}
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
