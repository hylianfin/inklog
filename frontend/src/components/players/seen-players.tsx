import Link from "next/link"

import { FailedCard, Loading } from "@/components/page-states"
import { PlayerAvatar } from "@/components/player-avatar"
import { Card, CardContent } from "@/components/ui/card"
import type { SeenPlayer, Splashtag } from "@/lib/api"
import { onDay } from "@/lib/dates"

/** The most players the server sends for one search. */
export const MOST_FOUND = 100

export const splashtagHref = ({ name, number }: Splashtag) =>
  `/splashtag?${new URLSearchParams({ name, number })}`

/** Players found in people's battles. Most of them never signed up. */
export function SeenPlayers({
  players,
  isCut,
  error,
  onRetry,
}: {
  players?: SeenPlayer[]
  /** The search matched more players than the server sends. */
  isCut: boolean
  error: unknown
  onRetry: () => void
}) {
  if (!players) {
    return error ? (
      <FailedCard error={error} onRetry={onRetry} />
    ) : (
      <Loading className="h-60" />
    )
  }
  if (players.length === 0) return null

  return (
    <section aria-labelledby="seen-players">
      <h2
        id="seen-players"
        className="mt-2 text-xl font-bold tracking-[-0.01em]"
      >
        Seen in battles
      </h2>
      <p className="mb-3 text-muted-foreground">
        {isCut
          ? "Only the players seen most often are shown. Type more of the name to find others."
          : "Found by their name in the game, in battles that others uploaded."}
      </p>
      <Card className="py-1.5 [--card-spacing:--spacing(4)] md:py-2">
        <CardContent>
          <ul>
            {players.map((player) => (
              <SeenPlayerRow
                key={`${player.name}#${player.number}`}
                player={player}
              />
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  )
}

function SeenPlayerRow({ player }: { player: SeenPlayer }) {
  return (
    <li className="flex items-center gap-3 py-3 not-first:border-t md:gap-5">
      <PlayerAvatar name={player.name} />
      <div className="min-w-0 flex-1 md:flex-[2_1_0]">
        <p className="truncate font-bold">
          <Link
            href={
              player.handle
                ? `/players/${player.handle}`
                : splashtagHref(player)
            }
            className="underline-offset-4 hover:underline"
          >
            {player.name}
            <span className="font-semibold text-muted-foreground">
              #{player.number}
            </span>
          </Link>
        </p>
        <p className="truncate text-sm text-muted-foreground">
          {player.handle ? `On Inklog as @${player.handle}` : player.title}
        </p>
      </div>
      <p className="hidden flex-[1_1_0] text-muted-foreground md:block">
        Last seen{" "}
        <time dateTime={player.lastSeenAt}>{onDay(player.lastSeenAt)}</time>
      </p>
      <p className="text-right tabular-nums md:w-32">
        <strong className="text-lg font-bold">
          {player.battles.toLocaleString("en-US")}
        </strong>{" "}
        {player.battles === 1 ? "battle" : "battles"}
      </p>
    </li>
  )
}
