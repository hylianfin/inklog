"use client"

import * as React from "react"
import Link from "next/link"
import useSWRInfinite from "swr/infinite"

import { EmptyCard } from "@/components/empty-card"
import { FilterTabs } from "@/components/filters"
import { FailedCard, Loading } from "@/components/page-states"
import { LogRow } from "@/components/settings/activity"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { get } from "@/hooks/use-api"
import type { AdminLogPage } from "@/lib/api"

const filters = [
  { value: "notable", label: "Worth a look" },
  { value: "all", label: "Everything" },
]

/** What happened to everyone's accounts, and what admins did. */
export function AuditLog() {
  const [filter, setFilter] = React.useState("notable")
  const pages = useSWRInfinite<AdminLogPage>(
    (_, previous: AdminLogPage | null) => {
      if (previous && !previous.nextBefore) return null
      const query = new URLSearchParams({
        notable: String(filter === "notable"),
      })
      if (previous?.nextBefore) query.set("before", `${previous.nextBefore}`)
      return `v1/admin/log?${query}`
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
          value={filter}
          onChange={setFilter}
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
          title={filter === "notable" ? "All quiet" : "Nothing yet"}
          description={
            filter === "notable"
              ? "Wrong passwords, copied app logins and what admins do show up here."
              : "Logins and changes to accounts show up here."
          }
        />
      ) : (
        <Card className="py-1.5 [--card-spacing:--spacing(4)] md:py-2">
          <CardContent>
            <ul>
              {entries.map((entry) => (
                <LogRow key={entry.id} entry={entry}>
                  {entry.handle && (
                    <>
                      <Link
                        href={`/players/${entry.handle}`}
                        className="font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        @{entry.handle}
                      </Link>
                      ,{" "}
                    </>
                  )}
                </LogRow>
              ))}
            </ul>
          </CardContent>
        </Card>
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
