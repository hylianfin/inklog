"use client"

import { cn } from "cn"
import useSWRInfinite from "swr/infinite"

import { mainCell, PlayerLink, TableCard } from "@/components/admin/list-parts"
import { EmptyCard } from "@/components/empty-card"
import { FilterTabs } from "@/components/filters"
import { FailedCard, Loading } from "@/components/page-states"
import { Button } from "@/components/ui/button"
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { get } from "@/hooks/use-api"
import { useQuery } from "@/hooks/use-query"
import { activityText, isAlarming } from "@/lib/activity"
import type { AdminLogPage } from "@/lib/api"
import { dateAndTime } from "@/lib/dates"
import { deviceName } from "@/lib/user-agent"

const filters = [
  { value: "notable", label: "Worth a look" },
  { value: "all", label: "Everything" },
]

/** What happened to everyone's accounts, and what admins did. */
export function AuditLog() {
  const { query, setQuery } = useQuery()
  const notable = query.get("show") !== "all"
  const pages = useSWRInfinite<AdminLogPage>(
    (_, previous: AdminLogPage | null) => {
      if (previous && !previous.nextBefore) return null
      const wanted = new URLSearchParams({ notable: String(notable) })
      if (previous?.nextBefore) wanted.set("before", `${previous.nextBefore}`)
      return `v1/admin/log?${wanted}`
    },
    get<AdminLogPage>
  )
  const entries = pages.data?.flatMap((page) => page.entries)
  const loadingMore =
    pages.isValidating && pages.size > (pages.data?.length ?? 0)

  return (
    <>
      <div>
        <FilterTabs
          label="Which entries"
          options={filters}
          value={notable ? "notable" : "all"}
          onChange={(show) => setQuery({ show: show === "all" ? show : null })}
        />
      </div>
      {!entries ? (
        pages.error ? (
          <FailedCard error={pages.error} onRetry={() => pages.mutate()} />
        ) : (
          <Loading />
        )
      ) : entries.length === 0 ? (
        <EmptyCard
          title={notable ? "All quiet" : "Nothing yet"}
          description={
            notable
              ? "Wrong passwords, copied app logins and what admins do show up here."
              : "Logins and changes to accounts show up here."
          }
        />
      ) : (
        <TableCard label="Activity log">
          <TableHeader>
            <TableRow>
              <TableHead>What happened</TableHead>
              <TableHead className="hidden md:table-cell">Player</TableHead>
              <TableHead className="hidden xl:table-cell">Device</TableHead>
              <TableHead className="hidden xl:table-cell">Network</TableHead>
              <TableHead className="hidden sm:table-cell">When</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell className={`${mainCell} whitespace-normal`}>
                  <p
                    className={cn(
                      "font-semibold text-balance wrap-anywhere",
                      isAlarming(entry) && "text-destructive"
                    )}
                  >
                    {activityText(entry)}
                  </p>
                  {/* What the columns say that don't fit. */}
                  <p className="text-sm wrap-anywhere text-muted-foreground xl:hidden">
                    {entry.handle && (
                      <span className="md:hidden">
                        <PlayerLink handle={entry.handle} />,{" "}
                      </span>
                    )}
                    {deviceName(entry.userAgent)}
                    {entry.network && `, from ${entry.network}`}
                    <time dateTime={entry.at} className="block sm:hidden">
                      {dateAndTime(entry.at)}
                    </time>
                  </p>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {entry.handle && <PlayerLink handle={entry.handle} />}
                </TableCell>
                <TableCell className="hidden xl:table-cell">
                  {deviceName(entry.userAgent)}
                </TableCell>
                <TableCell className="hidden tabular-nums xl:table-cell">
                  {entry.network}
                </TableCell>
                <TableCell className="hidden tabular-nums sm:table-cell">
                  <time dateTime={entry.at}>{dateAndTime(entry.at)}</time>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableCard>
      )}
      {pages.data?.at(-1)?.nextBefore && (
        <Button
          variant="outline"
          disabled={loadingMore}
          onClick={() => pages.setSize(pages.size + 1)}
          className="mx-auto"
        >
          {loadingMore ? "Loading…" : "Show older"}
        </Button>
      )}
    </>
  )
}
