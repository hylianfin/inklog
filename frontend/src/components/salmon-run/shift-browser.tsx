"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "cn"
import useSWRInfinite from "swr/infinite"

import { BattleGrid } from "@/components/battles/battle-card"
import { EmptyCard } from "@/components/empty-card"
import { ALL, FilterSelect, FilterTabs } from "@/components/filters"
import { FailedCard, Loading, LogInCard } from "@/components/page-states"
import { ShiftCard } from "@/components/salmon-run/shift-card"
import { Button, buttonVariants } from "@/components/ui/button"
import { get, useMe } from "@/hooks/use-api"
import { useQuery } from "@/hooks/use-query"
import type { ShiftPage } from "@/lib/api"
import { count, groupByDay } from "@/lib/battles"
import { dayName, timeOfDay } from "@/lib/dates"
import { uploaders } from "@/lib/nav"

const results = [
  { value: ALL, label: "All" },
  { value: "clear", label: "Cleared" },
  { value: "fail", label: "Failed" },
]

/** The Salmon Run shifts of whoever is logged in. */
export function MyShifts() {
  return (
    <React.Suspense fallback={<Loading />}>
      <Content />
    </React.Suspense>
  )
}

function Content() {
  const { me, error, retry } = useMe()

  if (me) return <ShiftBrowser />
  if (me === null) {
    return <LogInCard description="Your shifts are part of your account." />
  }
  if (error) return <FailedCard error={error} onRetry={retry} />
  return <Loading />
}

function ShiftBrowser() {
  const { query: address, setQuery } = useQuery()
  const result = address.get("result")
  const stage = address.get("stage")
  const pages = useSWRInfinite<ShiftPage>(
    (_, previous: ShiftPage | null) => {
      if (previous && !previous.nextCursor) return null
      const query = new URLSearchParams()
      if (result) query.set("result", result)
      if (stage) query.set("stage", stage)
      if (previous?.nextCursor) query.set("cursor", previous.nextCursor)
      return `v1/players/me/shifts?${query}`
    },
    get<ShiftPage>,
    // The list stays while a filtered one loads.
    { keepPreviousData: true }
  )

  const [first] = pages.data ?? []
  if (!first) {
    return pages.error ? (
      <FailedCard error={pages.error} onRetry={() => pages.mutate()} />
    ) : (
      <Loading />
    )
  }
  if (first.stages.length === 0 && first.totals.total === 0) {
    return (
      <EmptyCard
        title="No shifts yet"
        description="Shifts come from an uploader app, such as s3s. stat.ink’s export doesn’t have them."
      >
        <Link href={uploaders.href} className={cn(buttonVariants())}>
          Set up an uploader
        </Link>
      </EmptyCard>
    )
  }

  const { totals } = first
  const shifts = pages.data?.flatMap((page) => page.shifts) ?? []
  const hasMore = !!pages.data?.at(-1)?.nextCursor
  const loadingMore =
    pages.isValidating && pages.size > (pages.data?.length ?? 0)

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Result"
          options={results}
          value={result ?? ALL}
          onChange={(value) =>
            setQuery({ result: value === ALL ? null : value })
          }
        />
        <FilterSelect
          label="Stage"
          allLabel="All stages"
          options={first.stages.map(({ key, name }) => ({
            value: key,
            label: name,
          }))}
          value={stage ?? ALL}
          onChange={(value) =>
            setQuery({ stage: value === ALL ? null : value })
          }
          className="w-60"
        />
      </div>

      {totals.total === 0 ? (
        <EmptyCard
          title="No shifts match"
          description="Try another stage or result."
        >
          <Button
            variant="ink"
            onClick={() => setQuery({ result: null, stage: null })}
          >
            Clear filters
          </Button>
        </EmptyCard>
      ) : (
        <p
          role="status"
          className="flex flex-wrap gap-x-8 gap-y-1.5 text-lg [&_strong]:font-bold"
        >
          <strong>{count(totals.total, "shift", "shifts")}</strong>
          <span>
            <strong>
              {Math.round((totals.cleared / totals.total) * 100)}%
            </strong>{" "}
            cleared
          </span>
          {totals.goldenEggs !== null && (
            <span>
              <strong>{totals.goldenEggs}</strong> golden eggs on average
            </span>
          )}
        </p>
      )}

      {groupByDay(shifts, (shift) => dayName(shift.playedAt)).map((day) => (
        <section key={day.name} aria-label={day.name}>
          <div className="mb-3 flex items-baseline gap-3">
            <h2 className="text-xl font-bold tracking-[-0.01em]">{day.name}</h2>
            <p className="text-muted-foreground">
              {count(day.rows.length, "shift", "shifts")}
            </p>
          </div>
          <BattleGrid>
            {day.rows.map((shift) => (
              <ShiftCard
                key={shift.id}
                shift={shift}
                time={timeOfDay(shift.playedAt)}
              />
            ))}
          </BattleGrid>
        </section>
      ))}

      {hasMore && (
        <Button
          variant="outline"
          disabled={loadingMore}
          onClick={() => pages.setSize(pages.size + 1)}
          className="mx-auto"
        >
          {loadingMore ? "Loading…" : "Show more shifts"}
        </Button>
      )}
    </>
  )
}
