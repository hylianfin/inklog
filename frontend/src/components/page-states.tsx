"use client"

import Link from "next/link"
import { cn } from "cn"

import { EmptyCard } from "@/components/empty-card"
import { ImportGuide } from "@/components/import/import-guide"
import { Button, buttonVariants } from "@/components/ui/button"
import { errorMessage } from "@/lib/api"
import { CURRENT_GAME, findGame, type GameSlug } from "@/lib/games"

/** Grey boxes in the place of cards that are still loading. */
export function Loading({ className = "h-90" }: { className?: string }) {
  return (
    <div role="status" className={cn("rounded-xl bg-card p-7", className)}>
      <span className="sr-only">Loading…</span>
      <div className="grid gap-4 motion-safe:animate-pulse">
        <div className="h-7 w-1/3 rounded-md bg-secondary" />
        <div className="h-5 w-2/3 rounded-md bg-secondary" />
        <div className="h-5 w-1/2 rounded-md bg-secondary" />
      </div>
    </div>
  )
}

export function LogInCard({ description }: { description: string }) {
  return (
    <EmptyCard title="Log in first" description={description}>
      <div className="flex flex-wrap gap-3">
        <Link href="/login" className={buttonVariants()}>
          Log in
        </Link>
        <Link
          href="/signup"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Sign up
        </Link>
      </div>
    </EmptyCard>
  )
}

export function FailedCard({
  error,
  onRetry,
}: {
  error: unknown
  onRetry: () => void
}) {
  return (
    <EmptyCard title="That didn’t load" description={errorMessage(error)}>
      <Button variant="ink" onClick={onRetry}>
        Try again
      </Button>
    </EmptyCard>
  )
}

/** For a player who has just signed up, or has no battles of one game. */
export function NoBattlesCard({ game = CURRENT_GAME }: { game?: GameSlug }) {
  return (
    <EmptyCard
      title={
        game === CURRENT_GAME
          ? "No battles yet"
          : `No ${findGame(game)?.name} battles yet`
      }
      description="Bring your history from stat.ink, or log your first battle by hand."
    >
      <div className="flex flex-wrap gap-3">
        <ImportGuide game={game} />
        <Link
          href="/battles/new"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Log a battle
        </Link>
      </div>
    </EmptyCard>
  )
}
