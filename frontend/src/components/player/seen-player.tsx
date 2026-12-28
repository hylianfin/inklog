"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import { BattleCard, BattleGrid } from "@/components/battles/battle-card"
import { EmptyCard } from "@/components/empty-card"
import { FailedCard, Loading } from "@/components/page-states"
import { HighlightCards } from "@/components/player/highlight-cards"
import { ProfileBanner } from "@/components/player/profile-header"
import { StatsCard } from "@/components/player/stats-card"
import { WeaponsCard } from "@/components/player/weapons-card"
import { buttonVariants } from "@/components/ui/button"
import { useApi } from "@/hooks/use-api"
import { ApiError, type SeenProfile } from "@/lib/api"
import { battleHref } from "@/lib/battles"
import { onDay, timeAgo } from "@/lib/dates"
import { reportHref } from "@/lib/reports"

/** The page of a player as the game names them, whether on Inklog or not. */
export function SeenPlayerPage() {
  const params = useSearchParams()
  const name = params.get("name") ?? ""
  const number = params.get("number") ?? ""
  const { data: player, error, mutate } = useApi<SeenProfile>(
    name && number
      ? `v1/splashtags/profile?${new URLSearchParams({ name, number })}`
      : null
  )

  // Someone on Inklog has a page of their own, which knows more.
  const router = useRouter()
  const handle = player?.handle
  React.useEffect(() => {
    if (handle) router.replace(`/players/${handle}`)
  }, [handle, router])

  const missing = !name || !number
  if (
    missing ||
    (error instanceof ApiError && [400, 404].includes(error.status))
  ) {
    return (
      <EmptyCard
        title="No such player"
        description={
          missing
            ? "This link is missing the player’s name or number."
            : `${name}#${number} isn’t in any public battle on Inklog.`
        }
      >
        <Link href="/players" className={buttonVariants()}>
          Search players
        </Link>
      </EmptyCard>
    )
  }
  if (error) return <FailedCard error={error} onRetry={() => mutate()} />
  if (!player || handle) return <Loading className="h-120" />

  return (
    <>
      <ProfileBanner name={player.name} number={player.number}>
        <p className="text-[0.9375rem] text-muted-foreground md:text-base">
          {player.title && `${player.title}. `}
          {player.lastSeenAt && `Last seen ${onDay(player.lastSeenAt)}.`}
        </p>
      </ProfileBanner>

      <p className="rounded-xl bg-accent px-5 py-4 text-accent-foreground md:px-7">
        <strong className="font-bold">
          {player.claimedBy ? (
            <>
              On Inklog as{" "}
              <Link
                href={`/players/${player.claimedBy}`}
                className="underline underline-offset-4"
              >
                @{player.claimedBy}
              </Link>
              , without battles of their own yet.
            </>
          ) : (
            "Not on Inklog yet."
          )}
        </strong>{" "}
        These stats come from battles that other players uploaded, so they only cover part
        of what {player.name} has played.
      </p>

      <StatsCard total={player.total} />
      <HighlightCards stages={player.stages} modes={player.modes} />
      <WeaponsCard weapons={player.weapons} />

      <section aria-labelledby="seen-battles">
        <h2
          id="seen-battles"
          className="mt-2 mb-3 text-xl font-bold tracking-[-0.01em]"
        >
          Latest battles
        </h2>
        <BattleGrid>
          {player.latest.map((battle) => (
            <BattleCard
              key={battle.id}
              battle={battle}
              href={battleHref(battle)}
              time={timeAgo(battle.playedAt)}
            />
          ))}
        </BattleGrid>
      </section>

      <p className="text-sm text-muted-foreground">
        Is this you?{" "}
        <Link
          href="/signup"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Sign up
        </Link>{" "}
        and upload your battles to get your full stats. You can also make your
        profile private, which removes this page. Without an account,{" "}
        <Link
          href={reportHref(
            `/splashtag?${new URLSearchParams({ name: player.name, number: player.number })}`
          )}
          rel="nofollow"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          ask us to remove it
        </Link>
        .{" "}
        <Link
          href="/privacy#others"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Why is this here?
        </Link>
      </p>
    </>
  )
}
