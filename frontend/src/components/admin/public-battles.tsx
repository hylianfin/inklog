"use client"

import * as React from "react"
import Link from "next/link"
import { SearchIcon } from "lucide-react"
import { toast } from "sonner"
import useSWRInfinite from "swr/infinite"

import { Confirm } from "@/components/admin/confirm"
import { EmptyCard } from "@/components/empty-card"
import { FilterTabs } from "@/components/filters"
import { FailedCard, Loading } from "@/components/page-states"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { get, useRefresh } from "@/hooks/use-api"
import { useRequest } from "@/hooks/use-request"
import { useSettled } from "@/hooks/use-settled"
import { type PublicBattle, removeBattle, removeNote } from "@/lib/api"
import { battleHref, placeName, resultName } from "@/lib/battles"
import { dateAndTime } from "@/lib/dates"

type WrittenBattle = PublicBattle & {
  note: string | null
  linkUrl: string | null
  tags: string[]
}
type Page = { battles: WrittenBattle[]; nextCursor: string | null }

const filters = [
  { value: "written", label: "With notes" },
  { value: "all", label: "All" },
]

/** Everyone's public battles, to take away what shouldn't be there. */
export function PublicBattles() {
  const [filter, setFilter] = React.useState("written")
  const [player, setPlayer] = React.useState("")
  const wanted = useSettled(player.trim())
  const pages = useSWRInfinite<Page>((_, previous: Page | null) => {
    if (previous && !previous.nextCursor) return null
    const query = new URLSearchParams({
      player: wanted,
      written: String(filter === "written"),
    })
    if (previous?.nextCursor) query.set("cursor", previous.nextCursor)
    return `v1/admin/battles?${query}`
  }, get<Page>)
  const battles = pages.data?.flatMap((page) => page.battles)
  const loadingMore =
    pages.isValidating && pages.size > (pages.data?.length ?? 0)

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Which battles"
          options={filters}
          value={filter}
          onChange={setFilter}
        />
        <div className="relative w-full sm:w-72">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Search by handle"
            placeholder="Handle"
            maxLength={40}
            value={player}
            onChange={(event) => setPlayer(event.target.value)}
            className="pl-11"
          />
        </div>
      </div>
      {!battles ? (
        pages.error ? (
          <FailedCard error={pages.error} onRetry={() => pages.mutate()} />
        ) : (
          <Loading />
        )
      ) : battles.length === 0 ? (
        <EmptyCard
          title="No battles found"
          description={
            filter === "written"
              ? "Public battles with a note, a link or tags show up here."
              : "Battles of private profiles aren’t listed."
          }
        />
      ) : (
        <Card className="py-1.5 [--card-spacing:--spacing(4)] md:py-2">
          <CardContent>
            <ul>
              {battles.map((battle) => (
                <BattleRow
                  key={battle.id}
                  battle={battle}
                  onChanged={() => pages.mutate()}
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {pages.data?.at(-1)?.nextCursor && (
        <Button
          variant="outline"
          disabled={loadingMore}
          onClick={() => pages.setSize(pages.size + 1)}
          className="mx-auto"
        >
          {loadingMore ? "Loading…" : "Show older"}
        </Button>
      )}
    </>
  )
}

function BattleRow({
  battle,
  onChanged,
}: {
  battle: WrittenBattle
  onChanged: () => Promise<unknown>
}) {
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()
  const { note, linkUrl, tags, player } = battle
  const save = (change: () => Promise<void>, message: string) =>
    run(async () => {
      await change()
      // The totals on top change with it.
      await Promise.all([onChanged(), refresh()])
      toast.success(message, { id: "battle" })
    })

  return (
    <li className="flex flex-wrap items-start gap-x-6 gap-y-3 py-3.5 not-first:border-t">
      <div className="min-w-0 flex-[1_1_320px]">
        <p>
          <Link
            href={battleHref(battle)}
            className="font-bold underline-offset-4 hover:underline"
          >
            {placeName(battle)}
          </Link>
          , {resultName(battle).toLowerCase()}
        </p>
        <p className="text-sm text-muted-foreground">
          <Link
            href={`/players/${player.handle}`}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            @{player.handle}
          </Link>
          , {dateAndTime(battle.playedAt)}
        </p>
        {note && (
          <p className="mt-1.5 wrap-anywhere whitespace-pre-line">{note}</p>
        )}
        {/* Not a link: it can lead anywhere. */}
        {linkUrl && (
          <p className="mt-1.5 text-sm wrap-anywhere text-muted-foreground">
            {linkUrl}
          </p>
        )}
        {tags.length > 0 && (
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
              </Badge>
            ))}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {(note || linkUrl || tags.length > 0) && (
          <Confirm
            trigger={
              <Button variant="outline" disabled={pending}>
                Remove note
              </Button>
            }
            title="Remove the note?"
            description={`This removes the note, link and tags that @${player.handle} added. The battle stays. It can’t be undone.`}
            action="Remove note"
            onConfirm={() => save(() => removeNote(battle.id), "Note removed")}
          />
        )}
        <Confirm
          trigger={
            <Button variant="destructive" disabled={pending}>
              Remove battle
            </Button>
          }
          title="Remove this battle?"
          description={`It disappears from the profile and stats of @${player.handle} for good. It can’t be undone.`}
          action="Remove for good"
          onConfirm={() =>
            save(() => removeBattle(battle.id), "Battle removed")
          }
        />
      </div>
    </li>
  )
}
