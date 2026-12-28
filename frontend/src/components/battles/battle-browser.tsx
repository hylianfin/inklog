"use client"

import * as React from "react"
import useSWR from "swr"
import useSWRInfinite from "swr/infinite"

import { BattleCard, BattleGrid } from "@/components/battles/battle-card"
import { EmptyCard } from "@/components/empty-card"
import { ALL, FilterSelect, FilterTabs } from "@/components/filters"
import {
  FailedCard,
  Loading,
  LogInCard,
  NoBattlesCard,
} from "@/components/page-states"
import { Button } from "@/components/ui/button"
import { get, useApi, useMe } from "@/hooks/use-api"
import { useQuery } from "@/hooks/use-query"
import type { Battle, BattlePage, Breakdown, Totals } from "@/lib/api"
import {
  average,
  battleHref,
  count,
  groupByDay,
  isLoss,
  percent,
  record,
} from "@/lib/battles"
import { dayName, daysAgo, timeOfDay } from "@/lib/dates"
import {
  type Category,
  categoryFilter,
  CURRENT_GAME,
  type GameSlug,
  modesOf,
} from "@/lib/games"

const results = [
  { value: ALL, label: "All" },
  { value: "win", label: "Wins" },
  { value: "lose", label: "Losses" },
]

/** How many days to go back, today included. */
const times = [
  { value: "1", label: "Today" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
]

/** What each filter is called in the address, and for the server. */
const filterNames = [
  "result",
  "lobby",
  "rule",
  "stage",
  "weapon",
  "days",
] as const
const noFilters = Object.fromEntries(filterNames.map((name) => [name, null]))

/** The battles of whoever is logged in, all of them or one category. */
type Shown = { game?: GameSlug; category?: Category }

export function MyBattles(shown: Shown) {
  return (
    <React.Suspense fallback={<Loading />}>
      <Content {...shown} />
    </React.Suspense>
  )
}

function Content({ game = CURRENT_GAME, category }: Shown) {
  const { me, error, retry } = useMe()

  if (me) {
    return me.battlesByGame[game] ? (
      <BattleBrowser
        // Starts over when battles are added, by an import for example.
        key={me.battles}
        handle={me.handle}
        game={game}
        category={category}
      />
    ) : (
      <NoBattlesCard game={game} />
    )
  }
  if (me === null) {
    return <LogInCard description="Then your battles show up here." />
  }
  if (error) return <FailedCard error={error} onRetry={retry} />
  return <Loading />
}

function BattleBrowser({
  handle,
  game,
  category,
}: {
  handle: string
  game: GameSlug
  category?: Category
}) {
  const { query: address, setQuery } = useQuery()
  const chosen = (name: (typeof filterNames)[number]) =>
    address.get(name) ?? ALL
  const choose = (name: (typeof filterNames)[number]) => (value: string) =>
    setQuery({ [name]: value === ALL ? null : value })
  const isFiltered = filterNames.some((name) => address.has(name))

  const modes = category?.modes ?? modesOf(game)
  const base = `v1/players/${handle}`

  const within = category
    ? categoryFilter(category)
    : new URLSearchParams({ game })
  const query = new URLSearchParams(within)
  for (const name of filterNames) {
    const value = address.get(name)
    if (!value) continue
    if (name !== "days") query.set(name, value)
    else if (times.some((time) => time.value === value)) {
      query.set("from", daysAgo(Number(value) - 1))
    }
  }

  const lobbies = useOptions(base, "lobby", within)
  const weapons = useOptions(base, "weapon", within)
  const stages = useOptions(base, "stage", within).sort((a, b) =>
    a.label.localeCompare(b.label)
  )
  // What's on screen stays while the next answer loads.
  const summary = useSWR<Totals>(
    `${base}/stats/summary?${query}`,
    get<Totals>,
    {
      keepPreviousData: true,
    }
  )
  const pages = useSWRInfinite<BattlePage>(
    (index, previous: BattlePage | null) => {
      if (previous && !previous.nextCursor) return null
      const page = new URLSearchParams(query)
      page.set("limit", "50")
      if (previous?.nextCursor) page.set("cursor", previous.nextCursor)
      return `${base}/battles?${page}`
    },
    get<BattlePage>,
    { keepPreviousData: true }
  )

  const battles = pages.data?.flatMap((page) => page.battles)
  const hasMore = !!pages.data?.at(-1)?.nextCursor
  const loadingMore =
    pages.isValidating && pages.size > (pages.data?.length ?? 0)

  return (
    <>
      <div className="grid grid-cols-2 items-center gap-2 md:flex md:flex-wrap md:gap-3">
        <div className="col-span-2">
          <FilterTabs
            label="Result"
            options={results}
            value={chosen("result")}
            onChange={choose("result")}
          />
        </div>
        {lobbies.length > 1 && (
          <FilterSelect
            label="Battle type"
            allLabel="All types"
            options={lobbies}
            value={chosen("lobby")}
            onChange={choose("lobby")}
            className="w-full md:w-41.5"
          />
        )}
        {modes.length > 1 && (
          <FilterSelect
            label="Mode"
            allLabel="All modes"
            options={modes}
            value={chosen("rule")}
            onChange={choose("rule")}
            className="w-full md:w-37.5"
          />
        )}
        <FilterSelect
          label="Stage"
          allLabel="All stages"
          options={stages}
          value={chosen("stage")}
          onChange={choose("stage")}
          className="w-full md:w-41.5"
        />
        <FilterSelect
          label="Weapon"
          allLabel="All weapons"
          options={weapons}
          value={chosen("weapon")}
          onChange={choose("weapon")}
          className="w-full md:w-41.5"
        />
        <FilterSelect
          label="Time"
          allLabel="Any time"
          options={times}
          value={chosen("days")}
          onChange={choose("days")}
          className="w-full md:w-36"
        />
        {isFiltered && (
          <Button
            variant="ghost"
            aria-label="Clear filters"
            onClick={() => setQuery(noFilters)}
            className="w-fit px-3"
          >
            Clear
          </Button>
        )}
      </div>

      {summary.data && <Summary totals={summary.data} />}

      {battles ? (
        <Days battles={battles} hasMore={hasMore} />
      ) : pages.error ? (
        <FailedCard error={pages.error} onRetry={() => pages.mutate()} />
      ) : (
        <Loading />
      )}

      {battles?.length === 0 && (
        <EmptyCard title="No battles match" description="Try fewer filters." />
      )}

      {hasMore && (
        <Button
          variant="outline"
          disabled={loadingMore}
          onClick={() => pages.setSize(pages.size + 1)}
          className="mx-auto"
        >
          {loadingMore ? "Loading…" : "Show more battles"}
        </Button>
      )}
    </>
  )
}

/** Only what this player has battles with, so that no choice finds nothing. */
function useOptions(
  base: string,
  by: "lobby" | "stage" | "weapon",
  within: URLSearchParams
) {
  const { data } = useApi<Breakdown[]>(
    `${base}/stats/breakdown?by=${by}&${within}`
  )
  return (data ?? []).map(({ key, name }) => ({ value: key, label: name }))
}

function Summary({ totals }: { totals: Totals }) {
  return (
    <p
      role="status"
      className="flex flex-wrap gap-x-8 gap-y-1.5 text-lg [&_strong]:font-bold"
    >
      <strong>{count(totals.battles, "battle", "battles")}</strong>
      <span>
        <strong>{percent(totals.winRate)}</strong> won
      </span>
      <span>
        <strong>{average(totals.avgKill)}</strong> kills on average
      </span>
      <span>
        <strong>{average(totals.avgDeath)}</strong> deaths on average
      </span>
    </p>
  )
}

function Days({ battles, hasMore }: { battles: Battle[]; hasMore: boolean }) {
  const days = groupByDay(battles, (battle) => dayName(battle.playedAt))

  return days.map((day, index) => {
    // The rest of the last day may not have loaded, so it isn't added up.
    const complete = !hasMore || index < days.length - 1
    const wins = day.rows.filter(({ result }) => result === "win").length
    const losses = day.rows.filter(isLoss).length

    return (
      <section key={day.name} aria-label={day.name}>
        <div className="mb-3 flex items-baseline gap-3">
          <h2 className="text-xl font-bold tracking-[-0.01em]">{day.name}</h2>
          {complete && (
            <p className="text-muted-foreground">{record({ wins, losses })}</p>
          )}
        </div>
        <BattleGrid>
          {day.rows.map((battle) => (
            <BattleCard
              key={battle.id}
              battle={battle}
              href={battleHref(battle)}
              time={timeOfDay(battle.playedAt)}
            />
          ))}
        </BattleGrid>
      </section>
    )
  })
}
