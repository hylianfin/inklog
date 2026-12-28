"use client"

import Link from "next/link"

import { mainCell, TableCard } from "@/components/admin/list-parts"
import { EmptyCard } from "@/components/empty-card"
import { FilterTabs } from "@/components/filters"
import { FailedCard, Loading } from "@/components/page-states"
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useApi } from "@/hooks/use-api"
import { useQuery } from "@/hooks/use-query"
import type { Report } from "@/lib/api"
import { timeAgo } from "@/lib/dates"
import { reportReasons } from "@/lib/reports"

const filters = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
]

/** What visitors reported. What was decided is on the page of each one. */
export function Reports() {
  const { query, setQuery } = useQuery()
  const open = query.get("show") !== "closed"
  const { data, error, mutate } = useApi<Report[]>(
    `v1/admin/reports?open=${open}`
  )

  return (
    <>
      <div>
        <FilterTabs
          label="Which reports"
          options={filters}
          value={open ? "open" : "closed"}
          onChange={(show) =>
            setQuery({ show: show === "closed" ? show : null })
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
          title={open ? "No open reports" : "No closed reports"}
          description={
            open
              ? "What visitors send with the report form shows up here."
              : "Once you’ve decided about a report, it moves here for a year."
          }
        />
      ) : (
        <TableCard label={open ? "Open reports" : "Closed reports"}>
          <TableHeader>
            <TableRow>
              <TableHead>Report</TableHead>
              <TableHead className="hidden md:table-cell">From</TableHead>
              <TableHead className="hidden sm:table-cell">
                {open ? "Received" : "Closed"}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((report) => (
              <TableRow key={report.id} className="hover:bg-muted/60">
                <TableCell className={`${mainCell} py-0`}>
                  <Link
                    href={`/admin/reports/${report.id}`}
                    className="group block py-3"
                  >
                    <span className="block truncate font-bold underline-offset-4 group-hover:underline">
                      {reportReasons[report.reason]}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {report.message}
                    </span>
                  </Link>
                </TableCell>
                <TableCell className="hidden max-w-56 truncate md:table-cell">
                  {senderOf(report)}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {timeAgo(report.closedAt ?? report.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableCard>
      )}
    </>
  )
}

const senderOf = ({ name, handle, email }: Report) =>
  name ?? (handle ? `@${handle}` : (email ?? "Didn’t say"))
