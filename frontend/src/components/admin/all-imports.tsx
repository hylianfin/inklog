"use client"

import useSWR from "swr"

import { mainCell, PlayerLink, TableCard } from "@/components/admin/list-parts"
import { EmptyCard } from "@/components/empty-card"
import { FilterTabs } from "@/components/filters"
import { FailedCard, Loading } from "@/components/page-states"
import { Badge } from "@/components/ui/badge"
import type { ImportJob } from "@/components/import/import-api"
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { get } from "@/hooks/use-api"
import { useQuery } from "@/hooks/use-query"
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
  const { query, setQuery } = useQuery()
  const failed = query.get("show") === "failed"
  const { data, error, mutate } = useSWR<SiteImport[]>(
    `v1/admin/imports?failed=${failed}`,
    get<SiteImport[]>,
    { keepPreviousData: true }
  )

  return (
    <>
      <div>
        <FilterTabs
          label="Which imports"
          options={filters}
          value={failed ? "failed" : "all"}
          onChange={(show) =>
            setQuery({ show: show === "failed" ? show : null })
          }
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
          title={failed ? "No failed imports" : "No imports yet"}
          description="Imports from stat.ink show up here."
        />
      ) : (
        <TableCard label="Imports">
          <TableHeader>
            <TableRow>
              <TableHead>Import</TableHead>
              <TableHead className="hidden md:table-cell">Player</TableHead>
              <TableHead className="hidden lg:table-cell">From</TableHead>
              <TableHead className="hidden sm:table-cell">Started</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((job) => (
              <TableRow key={job.id}>
                <TableCell className={`${mainCell} whitespace-normal`}>
                  <p className="font-bold">
                    {count(job.imported, "battle", "battles")} added
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {job.skipped.toLocaleString("en-US")} already there
                    {job.invalid > 0 && `, ${job.invalid} couldn’t be read`}
                  </p>
                  {job.error && (
                    <p className="text-sm text-pretty wrap-anywhere text-destructive">
                      {job.error}
                    </p>
                  )}
                  <PlayerLink
                    handle={job.handle}
                    className="text-sm md:hidden"
                  />
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <PlayerLink handle={job.handle} />
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  {job.source === "file" ? "File" : "Token"}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {timeAgo(job.createdAt)}
                </TableCell>
                <TableCell>
                  <Badge variant={states[job.status].variant}>
                    {states[job.status].label}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableCard>
      )}
    </>
  )
}
