"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "cn"
import useSWRInfinite from "swr/infinite"

import { EmptyCard } from "@/components/empty-card"
import { ALL, FilterSelect, FilterTabs } from "@/components/filters"
import { FailedCard, Loading, LogInCard } from "@/components/page-states"
import { ResultBadge } from "@/components/result-badge"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card"
import { get, useMe } from "@/hooks/use-api"
import type { SalmonShift, ShiftPage } from "@/lib/api"
import { count, groupByDay } from "@/lib/battles"
import { dayName, timeOfDay } from "@/lib/dates"
import { uploaders } from "@/lib/nav"

const results = [
  { value: ALL, label: "All" },
  { value: "clear", label: "Cleared" },
  { value: "fail", label: "Failed" },
]

const noFilters = { result: ALL, stage: ALL }

/** The Salmon Run shifts of whoever is logged in. */
export function MyShifts() {
  const { me, error, retry } = useMe()

  if (me) return <ShiftBrowser />
  if (me === null) {
    return <LogInCard description="Your shifts are part of your account." />
  }
  if (error) return <FailedCard error={error} onRetry={retry} />
  return <Loading />
}

function ShiftBrowser() {
  const [filters, setFilters] = React.useState(noFilters)
  const pages = useSWRInfinite<ShiftPage>(
    (_, previous: ShiftPage | null) => {
      if (previous && !previous.nextCursor) return null
      const query = new URLSearchParams()
      if (filters.result !== ALL) query.set("result", filters.result)
      if (filters.stage !== ALL) query.set("stage", filters.stage)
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
          value={filters.result}
          onChange={(result) => setFilters({ ...filters, result })}
        />
        <FilterSelect
          label="Stage"
          allLabel="All stages"
          options={first.stages.map(({ key, name }) => ({
            value: key,
            label: name,
          }))}
          value={filters.stage}
          onChange={(stage) => setFilters({ ...filters, stage })}
          className="w-60"
        />
      </div>

      {totals.total === 0 ? (
        <EmptyCard
          title="No shifts match"
          description="Try another stage or result."
        >
          <Button variant="ink" onClick={() => setFilters(noFilters)}>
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
        <Card
          key={day.name}
          className="pb-2.5 [--card-spacing:--spacing(4)] md:pb-2.5"
        >
          <CardContent>
            <div className="mb-2 flex items-baseline gap-3">
              <CardTitle>{day.name}</CardTitle>
              <CardDescription>
                {count(day.rows.length, "shift", "shifts")}
              </CardDescription>
            </div>
            <ul>
              {day.rows.map((shift) => (
                <ShiftRow key={shift.id} shift={shift} />
              ))}
            </ul>
          </CardContent>
        </Card>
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

function outcome(shift: SalmonShift) {
  if (shift.clearWaves === null) return "Lost connection"
  if (!shift.cleared) return `Lost on wave ${shift.clearWaves + 1}`
  if (!shift.king) return "All waves"
  return shift.kingDefeated
    ? `Beat ${shift.king.name}`
    : `Lost to ${shift.king.name}`
}

function ShiftRow({ shift }: { shift: SalmonShift }) {
  const kind = shift.isBigRun
    ? "Big Run"
    : shift.isEggstraWork
      ? "Eggstra Work"
      : shift.isPrivate
        ? "Private"
        : null

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t py-3 md:gap-x-5">
      <ResultBadge win={shift.cleared} labels={["Clear", "Fail"]} />
      <p className="flex flex-[2_1_190px] flex-wrap items-center gap-x-2 font-bold">
        {shift.stage?.name ?? "Unknown stage"}
        {kind && <Badge variant="secondary">{kind}</Badge>}
      </p>
      <p className="flex-[1_1_110px] text-muted-foreground">
        {shift.dangerRate !== null && `Hazard ${Math.round(shift.dangerRate)}%`}
      </p>
      <p className="flex-[1_1_150px] text-muted-foreground">{outcome(shift)}</p>
      <p className="grid flex-1 grid-cols-[76px_1fr] items-baseline tabular-nums md:flex-[0_0_190px] md:grid-cols-[92px_1fr] xl:flex-[0_0_310px] xl:grid-cols-[92px_110px_1fr]">
        <span>
          <strong className="text-lg font-bold">
            {shift.goldenEggs ?? "–"}
          </strong>{" "}
          eggs
        </span>
        <span>
          <strong className="text-lg font-bold">{shift.rescues ?? "–"}</strong>{" "}
          rescues
        </span>
        <span className="hidden xl:inline">
          <strong className="text-lg font-bold">{shift.rescued ?? "–"}</strong>{" "}
          deaths
        </span>
      </p>
      <time
        dateTime={shift.playedAt}
        className="ml-auto w-12 flex-none text-right text-muted-foreground tabular-nums"
      >
        {timeOfDay(shift.playedAt)}
      </time>
    </li>
  )
}
