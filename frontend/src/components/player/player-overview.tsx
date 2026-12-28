"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "cn"
import { ChartNoAxesCombinedIcon } from "lucide-react"

import { EmptyCard } from "@/components/empty-card"
import { GameTabs } from "@/components/game-tabs"
import {
  FailedCard,
  Loading,
  LogInCard,
  NoBattlesCard,
} from "@/components/page-states"
import { HighlightCards } from "@/components/player/highlight-cards"
import { ProfileHeader } from "@/components/player/profile-header"
import { RecentBattles, SHOWN } from "@/components/player/recent-battles"
import { RecentShifts } from "@/components/player/salmon-run-card"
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
import { type GameSlug, mainGame } from "@/lib/games"

const HOUR = 60 * 60 * 1000

/** The page of whoever is logged in. */
export function MyStats() {
  const { me, error, retry } = useMe()

  if (me) return <Overview player={me} />
  if (me === null) {
    return (
      <LogInCard description="Inklog keeps your Splatoon battles and shows you what’s working." />
    )
  }
  if (error) return <FailedCard error={error} onRetry={retry} />
  return <Loading className="h-120" />
}

/** The page anyone can open, at the player's link. */
export function PlayerStats({ handle }: { handle: string }) {
  const {
    data: player,
    error,
    mutate,
  } = useApi<Profile>(`v1/players/${encodeURIComponent(handle)}`)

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
  const [chosen, setChosen] = React.useState<GameSlug>()
  const game = chosen ?? mainGame(player.battlesByGame)
  const base = `v1/players/${player.handle}`

  const total = useApi<Totals>(`${base}/stats/summary?game=${game}`)
  const day = useApi<Totals>(
    `${base}/stats/summary?game=${game}&from=${since.dayAgo}`
  )
  const today = useApi<Totals>(
    `${base}/stats/summary?game=${game}&from=${since.today}`
  )
  const weapons = useApi<Breakdown[]>(
    `${base}/stats/breakdown?game=${game}&by=weapon`
  )
  const stages = useApi<Breakdown[]>(
    `${base}/stats/breakdown?game=${game}&by=stage`
  )
  const modes = useApi<Breakdown[]>(
    `${base}/stats/breakdown?game=${game}&by=rule`
  )
  const weeks = useApi<Week[]>(
    `${base}/stats/trend?game=${game}&interval=week&timeZone=${timeZone()}`
  )
  const latest = useApi<BattlePage>(
    `${base}/battles?game=${game}&limit=${SHOWN}`
  )

  const requests = [total, day, today, weapons, stages, modes, weeks, latest]
  const failed = requests.find((request) => request.error && !request.data)
  if (failed) {
    return (
      <FailedCard
        error={failed.error}
        onRetry={() =>
          requests
            .filter(({ error }) => error)
            .forEach(({ mutate }) => mutate())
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

  return (
    <>
      <GameTabs
        battlesByGame={player.battlesByGame}
        value={game}
        onChange={setChosen}
      />
      <StatsCard total={total.data} lastDay={day.data}>
        <Link
          href={`/players/${player.handle}/stats`}
          className={cn(buttonVariants({ variant: "outline" }), "w-fit")}
        >
          <ChartNoAxesCombinedIcon />
          Detailed stats
        </Link>
      </StatsCard>
      <RecentBattles
        game={game}
        battles={latest.data.battles}
        today={today.data}
        isMe={player.isMe}
      />
      <div className="mt-2 flex flex-col gap-3 md:gap-4 lg:flex-row">
        <TrendCard weeks={weeks.data} className="min-w-0 lg:flex-1" />
        <HighlightCards stages={stages.data} modes={modes.data} isColumn />
      </div>
      <WeaponsCard weapons={weapons.data} />
      {game === "splatoon-3" && <RecentShifts player={player} />}
      {!player.isMe && <ReportLink page={`/players/${player.handle}`} />}
    </>
  )
}
