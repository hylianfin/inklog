"use client"

import Link from "next/link"
import useSWRInfinite from "swr/infinite"

import { BattleCard, BattleGrid } from "@/components/battles/battle-card"
import { EmptyCard } from "@/components/empty-card"
import {
  FailedCard,
  Loading,
  LogInCard,
  NoBattlesCard,
} from "@/components/page-states"
import { Button } from "@/components/ui/button"
import { get, useMe } from "@/hooks/use-api"
import type { MentionPage } from "@/lib/api"
import { battleHref, count } from "@/lib/battles"
import { dayName } from "@/lib/dates"

/** Battles that other players uploaded with whoever is logged in. */
export function Mentions() {
  const { me, error, retry } = useMe()

  if (me) return <MentionList />
  if (me === null) {
    return (
      <LogInCard description="Then Inklog looks for you in the battles that others uploaded." />
    )
  }
  if (error) return <FailedCard error={error} onRetry={retry} />
  return <Loading />
}

function MentionList() {
  const pages = useSWRInfinite<MentionPage>(
    (_, previous: MentionPage | null) => {
      if (previous && !previous.nextCursor) return null
      const query = new URLSearchParams({ limit: "24" })
      if (previous?.nextCursor) query.set("cursor", previous.nextCursor)
      return `v1/battles/mentions?${query}`
    },
    get<MentionPage>
  )

  const [first] = pages.data ?? []
  if (!first) {
    return pages.error ? (
      <FailedCard error={pages.error} onRetry={() => pages.mutate()} />
    ) : (
      <Loading />
    )
  }
  // Without a battle of their own or a name in Settings, there's no name in the game to look for.
  if (first.names.length === 0) {
    return (
      <>
        <p className="rounded-xl bg-accent px-5 py-4 text-accent-foreground md:px-7">
          Inklog looks for the name you have in the game. Fill it in under{" "}
          <Link href="/settings#profile" className="font-semibold underline underline-offset-4">
            Settings
          </Link>
          , or add a battle with an uploader or from stat.ink.
        </p>
        <NoBattlesCard />
      </>
    )
  }

  const names = first.names.map(({ name, number }) => `${name}#${number}`)
  const battles = pages.data?.flatMap((page) => page.battles) ?? []
  const hasMore = !!pages.data?.at(-1)?.nextCursor
  const loadingMore =
    pages.isValidating && pages.size > (pages.data?.length ?? 0)

  return (
    <>
      <p role="status" className="text-lg wrap-anywhere">
        <strong className="font-bold">
          {count(first.total, "battle", "battles")}
        </strong>{" "}
        with {new Intl.ListFormat("en-GB", { type: "disjunction" }).format(names)}
      </p>
      {battles.length === 0 ? (
        <EmptyCard
          title="Nobody has uploaded you yet"
          description="When someone you played with uploads a battle to a public profile, it shows up here."
        />
      ) : (
        <BattleGrid>
          {battles.map((battle) => (
            <BattleCard
              key={battle.id}
              battle={battle}
              player={battle.player}
              href={battleHref(battle)}
              time={dayName(battle.playedAt)}
              note={battle.ownId ? "You have this battle too" : undefined}
            />
          ))}
        </BattleGrid>
      )}
      {hasMore && (
        <Button
          variant="outline"
          disabled={loadingMore}
          onClick={() => pages.setSize(pages.size + 1)}
          className="mx-auto"
        >
          {loadingMore ? "Loading…" : "Show more battles"}
        </Button>
      )}
    </>
  )
}
