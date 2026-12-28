"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "cn"
import { ChartNoAxesCombinedIcon } from "lucide-react"

import { EmptyCard } from "@/components/empty-card"
import {
  FailedCard,
  Loading,
  LogInCard,
  NoBattlesCard,
} from "@/components/page-states"
import { HighlightCards } from "@/components/player/highlight-cards"
import { ProfileHeader } from "@/components/player/profile-header"
import { RecentBattles } from "@/components/player/recent-battles"
import { StatsCard } from "@/components/player/stats-card"
import { TrendCard } from "@/components/player/trend-card"
import { WeaponsCard } from "@/components/player/weapons-card"
import { ReportLink } from "@/components/report/report-link"
import { buttonVariants } from "@/components/ui/button"
import { useApi, useMe } from "@/hooks/use-api"
import {
  ApiError,
  type BattlePage,
  type Breakdown,
  type Profile,
  type Totals,
  type Week,
} from "@/lib/api"
import { startOfToday, timeZone } from "@/lib/dates"

const HOUR = 60 * 60 * 1000

/** The page of whoever is logged in. */
export function MyStats() {
  const { me, error, retry } = useMe()

  if (me) return <Overview player={me} />
  if (me === null) {
    return (
      <LogInCard description="Inklog keeps your Splatoon 3 battles and shows you what’s working." />
    )
  }
  if (error) return <FailedCard error={error} onRetry={retry} />
  return <Loading className="h-120" />
}

/** The page anyone can open, at the player's link. */
export function PlayerStats({ handle }: { handle: string }) {
  const { data: player, error, mutate } = useApi<Profile>(
    `v1/players/${encodeURIComponent(handle)}`
  )

  if (player) return <Overview player={player} />
  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyCard
        title="No such player"
        description={`Nobody on Inklog is called @${handle}. They may have changed their handle.`}
      />
    )
  }
  if (error instanceof ApiError && error.status === 403) {
    return (
      <EmptyCard
        title="This profile is private"
        description={`Only @${handle} and their teammates can see it.`}
      />
    )
  }
  if (error) return <FailedCard error={error} onRetry={() => mutate()} />
  return <Loading className="h-120" />
}

function Overview({ player }: { player: Profile }) {
  return (
    <>
      <ProfileHeader player={player} />
      {player.battles > 0 ? (
        // Loads everything again when battles are added.
        <Stats key={player.battles} player={player} />
      ) : player.isMe ? (
        <NoBattlesCard />
      ) : (
        <EmptyCard
          title="No battles yet"
          description={`${player.displayName} hasn’t logged any battles.`}
        />
      )}
    </>
  )
}

function Stats({ player }: { player: Profile }) {
  // Fixed when the page opens, or every render would ask for something new.
  const [since] = React.useState(() => ({
    today: startOfToday().toISOString(),
    // To the hour, so coming back to this page finds it already loaded.
    dayAgo: new Date(
      Math.ceil(Date.now() / HOUR) * HOUR - 24 * HOUR
    ).toISOString(),
  }))
  const base = `v1/players/${player.handle}`

  const total = useApi<Totals>(`${base}/stats/summary`)
  const day = useApi<Totals>(`${base}/stats/summary?from=${since.dayAgo}`)
  const today = useApi<Totals>(`${base}/stats/summary?from=${since.today}`)
  const weapons = useApi<Breakdown[]>(`${base}/stats/breakdown?by=weapon`)
  const stages = useApi<Breakdown[]>(`${base}/stats/breakdown?by=stage`)
  const modes = useApi<Breakdown[]>(`${base}/stats/breakdown?by=rule`)
  const weeks = useApi<Week[]>(
    `${base}/stats/trend?interval=week&timeZone=${timeZone()}`
  )
  const latest = useApi<BattlePage>(`${base}/battles?limit=7`)

  const requests = [total, day, today, weapons, stages, modes, weeks, latest]
  const failed = requests.find((request) => request.error && !request.data)
  if (failed) {
    return (
      <FailedCard
        error={failed.error}
        onRetry={() =>
          requests.filter(({ error }) => error).forEach(({ mutate }) => mutate())
        }
      />
    )
  }
  if (
    !total.data ||
    !day.data ||
    !today.data ||
    !weapons.data ||
    !stages.data ||
    !modes.data ||
    !weeks.data ||
    !latest.data
  ) {
    return <Loading className="h-120" />
  }

  // Phones get one column in their own order: the weekly trend comes before the
  // latest battles, then the highlights and weapons. The two-column wrapper is
  // `contents` there so every card can be ordered within <main>.
  return (
    <>
      <StatsCard total={total.data} lastDay={day.data} />
      <Link
        href={`/players/${player.handle}/stats`}
        className={cn(buttonVariants({ variant: "outline" }), "w-fit")}
      >
        <ChartNoAxesCombinedIcon />
        Detailed stats
      </Link>
      <HighlightCards
        stages={stages.data}
        modes={modes.data}
        className="order-3 md:order-none"
      />
      <div className="contents items-start gap-4 md:grid md:grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px]">
        <RecentBattles
          battles={latest.data.battles}
          today={today.data}
          total={player.isMe ? player.battles : undefined}
          className="order-2 md:order-none"
        />
        <TrendCard weeks={weeks.data} className="order-1 md:order-none" />
      </div>
      <WeaponsCard weapons={weapons.data} className="order-4 md:order-none" />
      {!player.isMe && (
        <ReportLink
          page={`/players/${player.handle}`}
          className="order-5 md:order-none"
        />
      )}
    </>
  )
}
