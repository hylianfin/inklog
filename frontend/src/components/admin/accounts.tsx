"use client"

import * as React from "react"
import Link from "next/link"
import { SearchIcon } from "lucide-react"
import useSWR from "swr"

import { AccountActions } from "@/components/admin/account-actions"
import { AccountDetails } from "@/components/admin/account-details"
import { EmptyCard } from "@/components/empty-card"
import { FailedCard, Loading } from "@/components/page-states"
import { PlayerAvatar } from "@/components/player-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { get } from "@/hooks/use-api"
import { useSettled } from "@/hooks/use-settled"
import type { AccountPage, AdminAccount } from "@/lib/api"
import { count } from "@/lib/battles"
import { onDay, timeAgo } from "@/lib/dates"

export function Accounts() {
  const [search, setSearch] = React.useState("")
  const [page, setPage] = React.useState(1)
  const wanted = useSettled(search.trim())

  const query = new URLSearchParams({ search: wanted, page: String(page) })
  const { data, error, mutate } = useSWR<AccountPage>(
    `v1/admin/players?${query}`,
    get<AccountPage>,
    // The list stays while the next one loads.
    { keepPreviousData: true }
  )
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="relative w-full sm:w-80">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Search accounts"
            placeholder="Name, handle or email"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            className="pl-11"
          />
        </div>
        {data && (
          <p role="status" className="text-muted-foreground">
            {count(data.total, "account", "accounts")}
          </p>
        )}
      </div>

      {!data ? (
        error ? (
          <FailedCard error={error} onRetry={() => mutate()} />
        ) : (
          <Loading />
        )
      ) : data.players.length === 0 ? (
        <EmptyCard
          title="No accounts found"
          description="Check the spelling, or search by email."
        />
      ) : (
        <Card className="py-1.5 [--card-spacing:--spacing(4)] md:py-2">
          <CardContent>
            <ul>
              {data.players.map((account) => (
                <AccountRow key={account.id} account={account} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <Button
            variant="outline"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Newer
          </Button>
          <p className="tabular-nums">
            Page {page} of {pages}
          </p>
          <Button
            variant="outline"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Older
          </Button>
        </div>
      )}
    </>
  )
}

function AccountRow({ account }: { account: AdminAccount }) {
  const [open, setOpen] = React.useState(false)
  const detailsId = React.useId()
  const logins = [
    account.hasDiscord && "Discord",
    account.hasPassword && "password",
  ].filter(Boolean)

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5 not-first:border-t">
      <PlayerAvatar
        name={account.displayName}
        src={account.avatarUrl ?? undefined}
      />
      <div className="min-w-0 flex-[1_1_220px]">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={`/players/${account.handle}`}
            className="truncate font-bold underline-offset-4 hover:underline"
          >
            {account.displayName}
          </Link>
          {account.role === "admin" && <Badge>Admin</Badge>}
          {account.suspendedAt ? (
            <Badge variant="destructive">Suspended</Badge>
          ) : (
            !account.isPublic && <Badge variant="secondary">Private</Badge>
          )}
        </p>
        <p className="truncate text-sm text-muted-foreground">
          @{account.handle}, {account.email}
        </p>
      </div>
      <div className="flex-[1_1_220px] text-sm text-muted-foreground">
        <p>
          {count(account.battles, "battle", "battles")}. Joined{" "}
          {onDay(account.joinedAt)}.
        </p>
        <p>
          {account.lastActiveAt
            ? `Active ${timeAgo(account.lastActiveAt).toLowerCase()}`
            : "Logged out"}
          {logins.length > 0 && `. Logs in with ${logins.join(" or ")}`}.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 md:w-80">
        <Button
          variant="outline"
          aria-expanded={open}
          aria-controls={detailsId}
          aria-label={`Details of ${account.displayName}`}
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Details"}
        </Button>
        {/* Admins can't act on each other, so there's nothing to show. */}
        {account.role !== "admin" && <AccountActions account={account} />}
      </div>
      <div id={detailsId} className="w-full empty:hidden">
        {open && <AccountDetails account={account} />}
      </div>
    </li>
  )
}
