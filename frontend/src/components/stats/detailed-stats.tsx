"use client"

import * as React from "react"
import useSWR from "swr"

import { EmptyCard } from "@/components/empty-card"
import { ALL, FilterSelect, FilterTabs } from "@/components/filters"
import { GameTabs } from "@/components/game-tabs"
import { FailedCard, Loading } from "@/components/page-states"
import { HowItWorks } from "@/components/stats/how-it-works"
import { MatchupsCard } from "@/components/stats/matchups-card"
import { RatesCard } from "@/components/stats/rates-card"
import { ScoreCard } from "@/components/stats/score-card"
import { TeammatesCard } from "@/components/stats/teammates-card"
import { WhenCard } from "@/components/stats/when-card"
import { WinRateCard } from "@/components/stats/win-rate-card"
import { get, useApi, useMe } from "@/hooks/use-api"
import {
  ApiError,
  type Details,
  type Matchup,
  type Profile,
  type SessionPart,
  type Teammate,
  type TimeOfDay,
  type Totals,
} from "@/lib/api"
import { startOfToday, timeZone } from "@/lib/dates"
import { type GameSlug, mainGame, modesOf } from "@/lib/games"

const DAY = 24 * 60 * 60 * 1000

const periods = [
  { value: ALL, label: "All time" },
  { value: "30", label: "30 days" },
  { value: "7", label: "7 days" },
]

/** Everything that's worked out from a player's battles. */
export function DetailedStats({ handle }: { handle: string }) {
  const { data: player, error, mutate } = useApi<Profile>(
    `v1/players/${encodeURIComponent(handle)}`
  )
  const [chosen, setChosen] = React.useState<GameSlug>()
  const [mode, setMode] = React.useState(ALL)
  const [period, setPeriod] = React.useState(ALL)

  if (!player) {
    if (error instanceof ApiError && [403, 404].includes(error.status)) {
      return (
        <EmptyCard
          title="Nothing to see here"
          description={`@${handle} isn’t on Inklog, or keeps their profile private.`}
        />
      )
    }
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading className="h-120" />
    )
  }

  const game = chosen ?? mainGame(player.battlesByGame)
  const query = new URLSearchParams({ game })
  if (mode !== ALL) query.set("rule", mode)
  if (period !== ALL) {
    const from = startOfToday().getTime() - Number(period) * DAY
    query.set("from", new Date(from).toISOString())
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <GameTabs
          battlesByGame={player.battlesByGame}
          value={game}
          onChange={(next) => {
            setChosen(next)
            // Not every game has every mode.
            setMode(ALL)
          }}
        />
        <FilterTabs
          label="Period"
          options={periods}
          value={period}
          onChange={setPeriod}
        />
        <FilterSelect
          label="Mode"
          allLabel="All modes"
          options={modesOf(game)}
          value={mode}
          onChange={setMode}
          className="w-37.5"
        />
      </div>
      <Cards player={player} query={query.toString()} />
      <HowItWorks />
    </>
  )
}

/** What's on screen stays while the numbers for another filter load. */
const useKept = <T,>(path: string | null) =>
  useSWR<T>(path, get<T>, { keepPreviousData: true })

function Cards({ player, query }: { player: Profile; query: string }) {
  const { me } = useMe()
  const isMe = me?.handle === player.handle
  const base = `v1/players/${encodeURIComponent(player.handle)}/stats`

  const totals = useKept<Totals>(`${base}/summary?${query}`)
  const details = useKept<Details>(`${base}/details?${query}`)
  const times = useKept<TimeOfDay[]>(
    `${base}/times?${query}&timeZone=${encodeURIComponent(timeZone())}`
  )
  const sessions = useKept<SessionPart[]>(`${base}/sessions?${query}`)
  const matchups = useKept<Matchup[]>(`${base}/matchups?${query}&minBattles=5`)
  // The server only tells players themselves who they were with.
  const teammates = useKept<Teammate[]>(
    isMe ? `${base}/teammates?${query}` : null
  )

  const requests = [totals, details, times, sessions, matchups, teammates]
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
    !totals.data ||
    !details.data ||
    !times.data ||
    !sessions.data ||
    !matchups.data
  ) {
    return <Loading className="h-120" />
  }
  if (totals.data.battles === 0) {
    return (
      <EmptyCard
        title="No battles match"
        description="Try another mode, or a longer period."
      />
    )
  }

  return (
    <>
      <div className="grid gap-3 md:gap-4 lg:grid-cols-2">
        <ScoreCard score={details.data.score} />
        <WinRateCard totals={totals.data} streaks={details.data.streaks} />
      </div>
      <RatesCard rates={details.data.perMinute} />
      <WhenCard times={times.data} sessions={sessions.data} />
      <MatchupsCard matchups={matchups.data} />
      {isMe && teammates.data && <TeammatesCard teammates={teammates.data} />}
    </>
  )
}
