"use client"

import * as React from "react"
import Link from "next/link"
import { SearchIcon } from "lucide-react"
import useSWR from "swr"

import { EmptyCard } from "@/components/empty-card"
import { FilterTabs } from "@/components/filters"
import { FailedCard, Loading, LogInCard } from "@/components/page-states"
import { FollowButton } from "@/components/player/follow-button"
import { MOST_FOUND, SeenPlayers } from "@/components/players/seen-players"
import { PlayerAvatar } from "@/components/player-avatar"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { get, useMe } from "@/hooks/use-api"
import { useSettled } from "@/hooks/use-settled"
import type { ListedPlayer, SeenPlayer } from "@/lib/api"
import { count, percent } from "@/lib/battles"

const lists = [
  { value: "everyone", label: "Everyone" },
  { value: "following", label: "Following" },
]

export function PlayerBrowser() {
  const [list, setList] = React.useState("everyone")
  const [search, setSearch] = React.useState("")
  const wanted = useSettled(search.trim())

  const query = new URLSearchParams({
    following: String(list === "following"),
    search: wanted,
  })
  const { me } = useMe()
  const { data: players, error, mutate } = useSWR<ListedPlayer[]>(
    `v1/players?${query}`,
    get<ListedPlayer[]>,
    // The list stays while the next one loads.
    { keepPreviousData: true }
  )

  // A search also finds players who only turned up in someone's battles.
  const searching = wanted !== "" && list === "everyone"
  const seen = useSWR<SeenPlayer[]>(
    searching ? `v1/splashtags?search=${encodeURIComponent(wanted)}` : null,
    get<SeenPlayer[]>,
    { keepPreviousData: true }
  )
  // Those already listed as Inklog players aren't repeated.
  const listed = new Set(players?.map((player) => player.handle))
  const others = searching
    ? seen.data?.filter(({ handle }) => !handle || !listed.has(handle))
    : []

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Show"
          options={lists}
          value={list}
          onChange={setList}
        />
        <div className="relative w-full sm:w-80">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Search players"
            placeholder="Any part of a name"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-11"
          />
        </div>
      </div>

      {searching && !!players?.length && (
        <h2 className="mt-2 text-xl font-bold tracking-[-0.01em]">On Inklog</h2>
      )}
      {/* While others were found, an empty list of Inklog players says little. */}
      {!(searching && players?.length === 0 && (!others || others.length > 0)) && (
        <Results
          players={players}
          error={error}
          onRetry={() => mutate()}
          searched={wanted !== ""}
          following={list === "following"}
          loggedOut={me === null}
        />
      )}
      {searching && (
        <SeenPlayers
          players={others}
          isCut={(seen.data?.length ?? 0) >= MOST_FOUND}
          error={seen.error}
          onRetry={() => seen.mutate()}
        />
      )}
    </>
  )
}

function Results({
  players,
  error,
  onRetry,
  searched,
  following,
  loggedOut,
}: {
  players?: ListedPlayer[]
  error: unknown
  onRetry: () => void
  searched: boolean
  following: boolean
  loggedOut: boolean
}) {
  if (following && loggedOut) {
    return <LogInCard description="Then you can follow players and find them here." />
  }
  if (!players) {
    return error ? <FailedCard error={error} onRetry={onRetry} /> : <Loading />
  }
  if (players.length === 0) {
    if (searched) {
      return (
        <EmptyCard
          title="No players found"
          description="Check the spelling, or search by the name they use in the game."
        />
      )
    }
    return following ? (
      <EmptyCard
        title="You don’t follow anyone yet"
        description="Follow players from the Everyone list and they’ll show up here."
      />
    ) : (
      <EmptyCard
        title="Nobody else is here yet"
        description="Players show up once they sign up with a public profile."
      />
    )
  }

  return (
    <>
      <p role="status" className="sr-only">
        {count(players.length, "player", "players")}
      </p>
      <Card className="py-1.5 [--card-spacing:--spacing(4)] md:py-2">
        <CardContent>
          <ul>
            {players.map((player) => (
              <PlayerRow key={player.handle} player={player} />
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  )
}

function PlayerRow({ player }: { player: ListedPlayer }) {
  return (
    <li className="flex items-center gap-3 py-3 not-first:border-t md:gap-5">
      <PlayerAvatar
        name={player.displayName}
        src={player.avatarUrl ?? undefined}
      />
      <div className="min-w-0 flex-1 md:flex-[2_1_0]">
        <p className="truncate font-bold">
          <Link
            href={`/players/${player.handle}`}
            className="underline-offset-4 hover:underline"
          >
            {player.displayName}
          </Link>
        </p>
        <p className="truncate text-sm text-muted-foreground">
          @{player.handle}
          {player.winRate !== null && (
            <span className="md:hidden">, {percent(player.winRate)} won</span>
          )}
        </p>
      </div>
      <p className="hidden flex-[1_1_0] text-muted-foreground md:block">
        {player.mainWeapon}
      </p>
      <p className="hidden w-32 tabular-nums md:block">
        <strong className="text-lg font-bold">
          {player.battles.toLocaleString("en-US")}
        </strong>{" "}
        {player.battles === 1 ? "battle" : "battles"}
      </p>
      <p className="hidden w-24 tabular-nums md:block">
        <strong className="text-lg font-bold">{percent(player.winRate)}</strong>
        {player.winRate !== null && " won"}
      </p>
      {player.isMe ? (
        <p className="w-27 text-center text-muted-foreground">You</p>
      ) : (
        <FollowButton player={player} />
      )}
    </li>
  )
}
