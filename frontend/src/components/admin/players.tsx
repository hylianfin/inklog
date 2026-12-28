"use client"

import Link from "next/link"
import useSWR from "swr"

import { mainCell, SearchField, TableCard } from "@/components/admin/list-parts"
import { EmptyCard } from "@/components/empty-card"
import { FailedCard, Loading } from "@/components/page-states"
import { PlayerAvatar } from "@/components/player-avatar"
import { Badge } from "@/components/ui/badge"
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
import type { AccountPage, AdminAccount } from "@/lib/api"
import { count } from "@/lib/battles"
import { dayName, timeAgo } from "@/lib/dates"

export function Players() {
  const { query, setQuery } = useQuery()
  const search = query.get("search") ?? ""
  const page = Math.max(1, Math.floor(Number(query.get("page"))) || 1)

  const { data, error, mutate } = useSWR<AccountPage>(
    `v1/admin/players?${new URLSearchParams({ search, page: String(page) })}`,
    get<AccountPage>,
    // The list stays while the next one loads.
    { keepPreviousData: true }
  )
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  const goTo = (next: number) => {
    setQuery({ page: next > 1 ? String(next) : null }, { step: true })
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <SearchField
          label="Search players"
          placeholder="Name, handle or email"
          maxLength={254}
          value={search}
          onSearch={(text) => setQuery({ search: text || null, page: null })}
        />
        {data && (
          <p role="status" className="text-muted-foreground">
            {count(data.total, "player", "players")}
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
          title="No players found"
          description="Check the spelling, or search by email."
        />
      ) : (
        <TableCard label="Players">
          <TableHeader>
            <TableRow>
              <TableHead>Player</TableHead>
              <TableHead className="hidden xl:table-cell">Email</TableHead>
              <TableHead className="hidden text-right sm:table-cell">
                Battles
              </TableHead>
              <TableHead className="hidden md:table-cell">Joined</TableHead>
              <TableHead className="hidden md:table-cell">
                Last active
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.players.map((account) => (
              <PlayerRow key={account.id} account={account} />
            ))}
          </TableBody>
        </TableCard>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <Button
            variant="outline"
            disabled={page === 1}
            onClick={() => goTo(page - 1)}
          >
            Newer
          </Button>
          <p className="tabular-nums">
            Page {page} of {pages}
          </p>
          <Button
            variant="outline"
            disabled={page >= pages}
            onClick={() => goTo(page + 1)}
          >
            Older
          </Button>
        </div>
      )}
    </>
  )
}

function PlayerRow({ account }: { account: AdminAccount }) {
  return (
    <TableRow className="hover:bg-muted/60">
      <TableCell className={`${mainCell} py-0`}>
        <Link
          href={`/admin/players/${account.handle}`}
          className="group flex items-center gap-3 py-3"
        >
          <PlayerAvatar
            name={account.displayName}
            src={account.avatarUrl ?? undefined}
            className="size-10"
          />
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate font-bold underline-offset-4 group-hover:underline">
                {account.displayName}
              </span>
              <AccountBadges account={account} />
            </span>
            <span className="block truncate text-sm text-muted-foreground">
              @{account.handle}
            </span>
          </span>
        </Link>
      </TableCell>
      <TableCell className="hidden max-w-64 truncate xl:table-cell">
        {account.email}
      </TableCell>
      <TableCell className="hidden text-right tabular-nums sm:table-cell">
        {account.battles.toLocaleString("en-US")}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {dayName(account.joinedAt)}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {account.lastActiveAt ? timeAgo(account.lastActiveAt) : "Logged out"}
      </TableCell>
    </TableRow>
  )
}

/** Only what's out of the ordinary. */
export function AccountBadges({ account }: { account: AdminAccount }) {
  return (
    <>
      {account.role === "admin" && <Badge>Admin</Badge>}
      {account.suspendedAt ? (
        <Badge variant="destructive">Suspended</Badge>
      ) : (
        !account.isPublic && <Badge variant="secondary">Private</Badge>
      )}
    </>
  )
}
