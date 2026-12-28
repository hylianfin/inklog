import Link from "next/link"

import { splashtagHref } from "@/components/players/seen-players"
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card"
import type { Teammate } from "@/lib/api"
import { count, percent, record } from "@/lib/battles"
import { onDay } from "@/lib/dates"

/** Who the player was in a team with most. Others don't get to see it. */
export function TeammatesCard({ teammates }: { teammates: Teammate[] }) {
  if (teammates.length === 0) return null

  return (
    <Card className="pb-2 md:pb-3">
      <CardContent>
        <CardTitle>Played with most</CardTitle>
        <CardDescription>
          Teammates in 3 battles or more. Only you can see this. Someone who
          changed their name in the game counts as someone new.
        </CardDescription>
        <ul className="mt-2">
          {teammates.map((mate) => (
            <li
              key={`${mate.name}#${mate.number}`}
              className="flex items-center justify-between gap-4 border-t py-3 first:border-t-0"
            >
              <div className="min-w-0">
                <Link
                  href={
                    mate.handle ? `/players/${mate.handle}` : splashtagHref(mate)
                  }
                  className="block truncate font-bold underline-offset-4 hover:underline"
                >
                  {mate.name}
                  <span className="font-semibold text-muted-foreground">
                    #{mate.number}
                  </span>
                </Link>
                <p className="text-sm text-muted-foreground">
                  {count(mate.battles, "battle", "battles")}, last{" "}
                  {onDay(mate.lastPlayedAt)}
                </p>
              </div>
              <p className="flex-none text-right">
                <strong className="block text-lg font-bold tabular-nums">
                  {percent(mate.winRate)}
                </strong>
                <span className="text-sm text-muted-foreground">
                  {record(mate)}
                </span>
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
