"use client"

import * as React from "react"
import useSWR from "swr"

import { BattleCard, BattleGrid } from "@/components/battles/battle-card"
import { EmptyCard } from "@/components/empty-card"
import { ALL, FilterTabs } from "@/components/filters"
import { FailedCard, Loading } from "@/components/page-states"
import { get } from "@/hooks/use-api"
import type { PublicBattle } from "@/lib/api"
import { battleHref } from "@/lib/battles"
import { timeAgo } from "@/lib/dates"
import { categoryFilter, findCategory, findGame } from "@/lib/games"

const categories = findGame("splatoon-3")?.categories ?? []
const tabs = [
  { value: ALL, label: "All" },
  ...categories.map(({ slug, name }) => ({ value: slug, label: name })),
]

export function PublicBattles() {
  const [tab, setTab] = React.useState(ALL)

  const category = findCategory("splatoon-3", tab)
  const query = category ? categoryFilter(category) : new URLSearchParams()
  query.set("limit", "15")
  const { data, error, mutate } = useSWR<{ battles: PublicBattle[] }>(
    `v1/battles?${query}`,
    get<{ battles: PublicBattle[] }>,
    // The list stays while the next one loads.
    { keepPreviousData: true }
  )

  return (
    <section aria-labelledby="public-battles" className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 md:mb-4">
        <h2
          id="public-battles"
          className="text-3xl font-extrabold tracking-[-0.02em]"
        >
          Public battles
        </h2>
        <FilterTabs
          label="Category"
          options={tabs}
          value={tab}
          onChange={setTab}
        />
      </div>

      {!data ? (
        error ? (
          <FailedCard error={error} onRetry={() => mutate()} />
        ) : (
          <Loading className="h-120" />
        )
      ) : data.battles.length === 0 ? (
        <EmptyCard
          title="No battles yet"
          description="Nobody has logged one of these. Yours could be first."
        />
      ) : (
        <BattleGrid>
          {data.battles.map((battle) => (
            <BattleCard
              key={battle.id}
              battle={battle}
              player={battle.player}
              href={battleHref(battle)}
              time={timeAgo(battle.playedAt)}
            />
          ))}
        </BattleGrid>
      )}
    </section>
  )
}
