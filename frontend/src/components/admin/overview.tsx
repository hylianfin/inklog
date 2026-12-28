"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronRightIcon } from "lucide-react"

import { Growth } from "@/components/admin/growth"
import { PlayerLink } from "@/components/admin/list-parts"
import { FailedCard, Loading } from "@/components/page-states"
import { LogRow } from "@/components/settings/activity"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { useApi } from "@/hooks/use-api"
import type { AdminLogPage, AdminOverview, SiteSettings } from "@/lib/api"
import { count } from "@/lib/battles"

/** The latest entries of the log that are shown. */
const SHOWN = 6

/** "14.2 MB" */
const megabytes = (bytes: number) =>
  `${(bytes / 1_000_000).toLocaleString("en-US", { maximumFractionDigits: 1 })} MB`

const number = (n: number) => n.toLocaleString("en-US")

export function Overview() {
  const { data, error, mutate } = useApi<AdminOverview>("v1/admin/overview")

  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading />
    )
  }

  return (
    <>
      <Numbers overview={data} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Waiting overview={data} />
        <Latest />
      </div>
      <Growth />
    </>
  )
}

function Numbers({ overview: data }: { overview: AdminOverview }) {
  const stats = [
    {
      label: "Players",
      value: number(data.players),
      detail: `${number(data.newPlayers)} new this week`,
    },
    {
      label: "Active this week",
      value: number(data.activePlayers),
      detail: `${number(data.suspended)} suspended`,
    },
    {
      label: "Battles",
      value: number(data.battles),
      detail: `${number(data.newBattles)} added this week`,
    },
    {
      label: "Imports this week",
      value: number(data.imports),
      detail: `${number(data.failedImports)} failed`,
    },
    {
      label: "Database",
      value: megabytes(data.databaseBytes),
      detail: "Free plan: 500 MB",
    },
  ]

  return (
    <Card role="region" aria-label="In numbers">
      <CardContent>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3 xl:grid-cols-5">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-sm text-muted-foreground">{stat.label}</dt>
              <dd className="text-3xl font-bold tracking-[-0.02em] tabular-nums">
                {stat.value}
              </dd>
              <dd className="text-sm text-muted-foreground">{stat.detail}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}

/** What an admin should look at, or may have forgotten to turn off. */
function Waiting({ overview }: { overview: AdminOverview }) {
  const { data: site } = useApi<SiteSettings>("v1/site")
  const { openReports, failedImports } = overview
  const items = [
    openReports > 0 && {
      text: count(openReports, "open report", "open reports"),
      href: "/admin/reports",
    },
    failedImports > 0 && {
      text: `${count(failedImports, "import", "imports")} failed this week`,
      href: "/admin/imports?show=failed",
    },
    site?.signUpsPaused && { text: "Sign-ups are paused", href: "/admin/site" },
    site?.uploadsPaused && {
      text: "New battles are paused",
      href: "/admin/site",
    },
    site?.notice && {
      text: "A message is on top of every page",
      href: "/admin/site",
    },
  ].filter((item) => !!item)

  return (
    <Card>
      <CardContent>
        <CardTitle>Waiting for you</CardTitle>
        {items.length === 0 ? (
          <p className="mt-1 text-muted-foreground">
            Nothing right now. New reports show up here.
          </p>
        ) : (
          <ul className="mt-1.5 -mb-2">
            {items.map(({ text, href }) => (
              <li key={text} className="not-first:border-t">
                <Link
                  href={href}
                  className="flex items-center justify-between gap-3 py-3 font-semibold transition-colors hover:text-primary"
                >
                  {text}
                  <ChevronRightIcon
                    aria-hidden="true"
                    className="size-4.5 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function Latest() {
  const { data, error, mutate } = useApi<AdminLogPage>(
    "v1/admin/log?notable=true"
  )

  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading />
    )
  }

  return (
    <Card>
      <CardContent>
        <div className="flex items-baseline justify-between gap-4">
          <CardTitle>Worth a look</CardTitle>
          <Link
            href="/admin/log"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            See the log
          </Link>
        </div>
        {data.entries.length === 0 ? (
          <p className="mt-1 text-muted-foreground">
            Wrong passwords, copied app logins and what admins do show up here.
          </p>
        ) : (
          <ul className="mt-1.5 -mb-2">
            {data.entries.slice(0, SHOWN).map((entry) => (
              <LogRow key={entry.id} entry={entry}>
                {entry.handle && (
                  <>
                    <PlayerLink handle={entry.handle} />,{" "}
                  </>
                )}
              </LogRow>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
