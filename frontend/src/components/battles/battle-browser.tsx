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
import { dayName, timeOfDay } from "@/lib/dates"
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

const noFilters = { result: ALL, mode: ALL, weapon: ALL }

/** The battles of whoever is logged in, all of them or one category. */
export function MyBattles({
  game = CURRENT_GAME,
  category,
}: {
  game?: GameSlug
  category?: Category
}) {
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
  const [filters, setFilters] = React.useState(noFilters)
  const modes = category?.modes ?? modesOf(game)
  const base = `v1/players/${handle}`

  const query = category
    ? categoryFilter(category)
    : new URLSearchParams({ game })
  if (filters.mode !== ALL) query.set("rule", filters.mode)
  if (filters.result !== ALL) query.set("result", filters.result)
  if (filters.weapon !== ALL) query.set("weapon", filters.weapon)

  const weapons = useApi<Breakdown[]>(`${base}/stats/breakdown?game=${game}&by=weapon`)
  // What's on screen stays while the next answer loads.
  const summary = useSWR<Totals>(`${base}/stats/summary?${query}`, get<Totals>, {
    keepPreviousData: true,
  })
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
  const loadingMore = pages.isValidating && pages.size > (pages.data?.length ?? 0)

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Result"
          options={results}
          value={filters.result}
          onChange={(result) => setFilters({ ...filters, result })}
        />
        {modes.length > 1 && (
          <FilterSelect
            label="Mode"
            allLabel="All modes"
            options={modes}
            value={filters.mode}
            onChange={(mode) => setFilters({ ...filters, mode })}
            className="w-37.5"
          />
        )}
        <FilterSelect
          label="Weapon"
          allLabel="All weapons"
          options={(weapons.data ?? []).map(({ key, name }) => ({
            value: key,
            label: name,
          }))}
          value={filters.weapon}
          onChange={(weapon) => setFilters({ ...filters, weapon })}
          className="w-41.5"
        />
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
        <EmptyCard
          title="No battles match"
          description="Try another mode or weapon."
        >
          <Button variant="ink" onClick={() => setFilters(noFilters)}>
            Clear filters
          </Button>
        </EmptyCard>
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
