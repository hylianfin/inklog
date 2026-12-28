import Link from "next/link"
import { cn } from "cn"

import { BattleResultBadge } from "@/components/result-badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card"
import type { Battle, Totals } from "@/lib/api"
import { battleHref, count, placeName, record } from "@/lib/battles"
import { dayName, timeOfDay } from "@/lib/dates"

/** Phones show a shorter list. */
const SHOWN_ON_PHONE = 5

/** Today's battles, or the latest ones on a day without any. */
export function RecentBattles({
  battles,
  today,
  total,
  className,
}: {
  battles: Battle[]
  today: Totals
  /** For the link to all battles, which only your own page has. */
  total?: number
  className?: string
}) {
  const playedToday = today.battles > 0
  const shown = playedToday
    ? battles.filter((battle) => dayName(battle.playedAt) === "Today")
    : battles

  return (
    <Card
      className={cn("pb-2 [--card-spacing:--spacing(4)] md:pb-3.5", className)}
    >
      <CardContent>
        <div className="mb-1 flex items-end justify-between gap-4 md:mb-1.5">
          <div className="md:flex-1">
            <CardTitle>{playedToday ? "Today" : "Latest battles"}</CardTitle>
            <CardDescription className="text-[0.9375rem]">
              {playedToday
                ? record(today)
                : battles[0] && `Last played: ${dayName(battles[0].playedAt)}`}
            </CardDescription>
          </div>
          <p aria-hidden="true" className="text-xs text-muted-foreground md:hidden">
            Kills / deaths
          </p>
          <div
            aria-hidden="true"
            className="hidden grid-cols-[repeat(3,54px)] text-right text-xs text-muted-foreground md:grid"
          >
            <span>Kills</span>
            <span>Deaths</span>
            <span>Assists</span>
          </div>
          <div className="hidden w-11 md:block" />
        </div>

        <ul>
          {shown.map((battle, index) => (
            <BattleRow
              key={battle.id}
              battle={battle}
              hiddenOnPhone={index >= SHOWN_ON_PHONE}
            />
          ))}
        </ul>

        {total !== undefined && (
          <Link
            href="/battles"
            className="hidden border-t pt-3.5 pb-2.5 font-bold text-primary md:block"
          >
            See {total > 1 && "all "}
            {count(total, "battle", "battles")}
          </Link>
        )}
      </CardContent>
    </Card>
  )
}

function BattleRow({
  battle,
  hiddenOnPhone,
}: {
  battle: Battle
  hiddenOnPhone: boolean
}) {
  return (
    <li
      className={`${hiddenOnPhone ? "hidden md:flex" : "flex"} relative items-center gap-3 border-t py-3 md:gap-4 md:first:border-t-0`}
    >
      <BattleResultBadge result={battle.result} />
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          {/* Stretched over the whole row. */}
          <Link
            href={battleHref(battle)}
            className="underline-offset-4 after:absolute after:inset-0 hover:underline"
          >
            {placeName(battle)}
          </Link>
        </p>
        <p className="text-sm text-muted-foreground">
          {[battle.rule?.name, battle.weapon?.name].filter(Boolean).join(", ")}
        </p>
      </div>
      <p className="text-lg font-bold whitespace-nowrap md:hidden">
        {battle.kill ?? "–"}
        <span className="sr-only"> kills</span> / {battle.death ?? "–"}
        <span className="sr-only"> deaths</span>
      </p>
      <p className="hidden grid-cols-[repeat(3,54px)] text-right text-lg font-bold tabular-nums md:grid">
        <span>
          {battle.kill ?? "–"}
          <span className="sr-only"> kills </span>
        </span>
        <span>
          {battle.death ?? "–"}
          <span className="sr-only"> deaths </span>
        </span>
        <span>
          {battle.assist ?? "–"}
          <span className="sr-only"> assists </span>
        </span>
      </p>
      <time
        dateTime={battle.playedAt}
        className="hidden w-11 text-right text-sm text-muted-foreground tabular-nums md:block"
      >
        {timeOfDay(battle.playedAt)}
      </time>
    </li>
  )
}
