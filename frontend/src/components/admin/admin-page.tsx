"use client"

import * as React from "react"

import { Accounts } from "@/components/admin/accounts"
import { AllImports } from "@/components/admin/all-imports"
import { Announcements } from "@/components/admin/announcements"
import { AuditLog } from "@/components/admin/audit-log"
import { HiddenPlayers } from "@/components/admin/hidden-players"
import { Overview } from "@/components/admin/overview"
import { PublicBattles } from "@/components/admin/public-battles"
import { Reports } from "@/components/admin/reports"
import { SiteControls } from "@/components/admin/site-controls"
import { FilterTabs } from "@/components/filters"
import { NotFoundMessage } from "@/components/not-found-message"
import { PageMain } from "@/components/page-main"
import { FailedCard, Loading } from "@/components/page-states"
import { useApi, useMe } from "@/hooks/use-api"
import type { AdminOverview } from "@/lib/api"
import { admin } from "@/lib/nav"

const tabs = [
  { value: "players", label: "Players", Content: Accounts },
  { value: "reports", label: "Reports", Content: Reports },
  { value: "news", label: "Announcements", Content: Announcements },
  { value: "battles", label: "Battles", Content: PublicBattles },
  { value: "hidden", label: "Hidden", Content: HiddenPlayers },
  { value: "imports", label: "Imports", Content: AllImports },
  { value: "log", label: "Log", Content: AuditLog },
  { value: "site", label: "Site", Content: SiteControls },
]

/**
 * To anyone who isn't an admin, this page doesn't exist. That's only what they
 * see: the server decides who gets the data and who may change it.
 */
export function AdminPage() {
  const { me, error, retry } = useMe()

  if (me === null || (me && me.role !== "admin")) return <NotFoundMessage />

  return (
    <PageMain title={admin.label}>
      {me ? (
        <Tabs />
      ) : error ? (
        <FailedCard error={error} onRetry={retry} />
      ) : (
        <Loading />
      )}
    </PageMain>
  )
}

function Tabs() {
  const [tab, setTab] = React.useState("players")
  const { data } = useApi<AdminOverview>("v1/admin/overview")
  const { Content } = tabs.find(({ value }) => value === tab) ?? tabs[0]

  return (
    <>
      <Overview />
      {/* Scrolls sideways on phones. */}
      <div className="-mx-4 overflow-x-auto px-4 py-1 md:mx-0 md:px-0">
        <FilterTabs
          label="Show"
          options={tabs.map(({ value, label }) => ({
            value,
            label:
              value === "reports" && data?.openReports
                ? `${label} (${data.openReports})`
                : label,
          }))}
          value={tab}
          onChange={setTab}
        />
      </div>
      <Content />
    </>
  )
}
