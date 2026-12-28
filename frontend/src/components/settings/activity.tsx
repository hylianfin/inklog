"use client"

import * as React from "react"

import { FailedCard } from "@/components/page-states"
import { Button } from "@/components/ui/button"
import { useApi } from "@/hooks/use-api"
import { activityText, isAlarming } from "@/lib/activity"
import type { LogEntry } from "@/lib/api"
import { dateAndTime } from "@/lib/dates"
import { deviceName } from "@/lib/user-agent"

const SHOWN = 6

/** What happened to the account lately. */
export function Activity() {
  const { data, error, mutate } = useApi<LogEntry[]>("v1/account/activity")
  const [all, setAll] = React.useState(false)

  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <p role="status" className="text-muted-foreground">
        Loading…
      </p>
    )
  }
  if (data.length === 0) {
    return <p className="text-muted-foreground">Nothing yet.</p>
  }

  return (
    <>
      <ul>
        {(all ? data : data.slice(0, SHOWN)).map((entry) => (
          <LogRow key={entry.id} entry={entry} />
        ))}
      </ul>
      {!all && data.length > SHOWN && (
        <Button variant="outline" onClick={() => setAll(true)} className="mt-3">
          Show more
        </Button>
      )}
    </>
  )
}

export function LogRow({
  entry,
  children,
}: {
  entry: LogEntry
  /** Whose account it's about, where that isn't clear. */
  children?: React.ReactNode
}) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 border-t py-3 first:border-t-0">
      <div className="min-w-0 flex-[1_1_260px]">
        <p
          className={
            isAlarming(entry)
              ? "font-semibold text-balance text-destructive"
              : "font-semibold text-balance"
          }
        >
          {activityText(entry)}
        </p>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {children}
          {deviceName(entry.userAgent)}
          {entry.network && `, from ${entry.network}`}
        </p>
      </div>
      <time
        dateTime={entry.at}
        className="text-sm text-muted-foreground tabular-nums"
      >
        {dateAndTime(entry.at)}
      </time>
    </li>
  )
}
