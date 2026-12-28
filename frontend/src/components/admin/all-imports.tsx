"use client"

import * as React from "react"
import Link from "next/link"
import useSWR from "swr"

import { EmptyCard } from "@/components/empty-card"
import { FilterTabs } from "@/components/filters"
import { FailedCard, Loading } from "@/components/page-states"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import type { ImportJob } from "@/components/import/import-api"
import { get } from "@/hooks/use-api"
import { count } from "@/lib/battles"
import { timeAgo } from "@/lib/dates"

type SiteImport = ImportJob & { handle: string }

const filters = [
  { value: "all", label: "All" },
  { value: "failed", label: "Failed" },
]

const states = {
  queued: { label: "Waiting", variant: "secondary" },
  running: { label: "Running", variant: "secondary" },
  done: { label: "Done", variant: "win" },
  failed: { label: "Failed", variant: "destructive" },
} as const

/** The latest imports from stat.ink, of everyone. */
export function AllImports() {
  const [filter, setFilter] = React.useState("all")
  const { data, error, mutate } = useSWR<SiteImport[]>(
    `v1/admin/imports?failed=${filter === "failed"}`,
    get<SiteImport[]>,
    { keepPreviousData: true }
  )

  return (
    <>
      <div>
        <FilterTabs
          label="Which imports"
          options={filters}
          value={filter}
          onChange={setFilter}
        />
      </div>
      {!data ? (
        error ? (
          <FailedCard error={error} onRetry={() => mutate()} />
        ) : (
          <Loading />
        )
      ) : data.length === 0 ? (
        <EmptyCard
          title={filter === "failed" ? "No failed imports" : "No imports yet"}
          description="Imports from stat.ink show up here."
        />
      ) : (
        <Card className="py-1.5 [--card-spacing:--spacing(4)] md:py-2">
          <CardContent>
            <ul>
              {data.map((job) => (
                <li
                  key={job.id}
                  className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3.5 not-first:border-t"
                >
                  <Badge variant={states[job.status].variant}>
                    {states[job.status].label}
                  </Badge>
                  <Link
                    href={`/players/${job.handle}`}
                    className="flex-[1_1_140px] truncate font-bold underline-offset-4 hover:underline"
                  >
                    @{job.handle}
                  </Link>
                  <p className="min-w-0 flex-[3_1_300px]">
                    {count(job.imported, "battle", "battles")} added,{" "}
                    {job.skipped.toLocaleString("en-US")} already there
                    {job.invalid > 0 && `, ${job.invalid} couldn’t be read`}
                    {job.error && (
                      <span className="block text-sm text-muted-foreground">
                        {job.error}
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {job.source === "file" ? "File" : "Token"},{" "}
                    {timeAgo(job.createdAt).toLowerCase()}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  )
}
