"use client"

import { Growth } from "@/components/admin/growth"
import { FailedCard, Loading } from "@/components/page-states"
import { Card } from "@/components/ui/card"
import { useApi } from "@/hooks/use-api"
import type { AdminOverview } from "@/lib/api"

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
      <Loading className="h-32" />
    )
  }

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
    // A server without the latest update doesn't send it.
    ...(data.databaseBytes
      ? [
          {
            label: "Database",
            value: megabytes(data.databaseBytes),
            detail: "Free plan: 500 MB",
          },
        ]
      : []),
  ]

  return (
    <Card role="region" aria-label="Overview" className="p-5 md:px-7 md:py-6.5">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-5">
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
      <Growth />
    </Card>
  )
}
