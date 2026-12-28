"use client"

import Link from "next/link"
import { toast } from "sonner"
import useSWRInfinite from "swr/infinite"

import type { Question } from "@/components/admin/confirm"
import {
  mainCell,
  PlayerLink,
  RowMenu,
  SearchField,
  TableCard,
} from "@/components/admin/list-parts"
import { EmptyCard } from "@/components/empty-card"
import { FilterTabs } from "@/components/filters"
import { FailedCard, Loading } from "@/components/page-states"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { get, useRefresh } from "@/hooks/use-api"
import { useQuery } from "@/hooks/use-query"
import { useRequest } from "@/hooks/use-request"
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
  const { query, setQuery } = useQuery()
  const written = query.get("show") !== "all"
  const player = query.get("player") ?? ""
  const pages = useSWRInfinite<Page>(
    (_, previous: Page | null) => {
      if (previous && !previous.nextCursor) return null
      const wanted = new URLSearchParams({ player, written: String(written) })
      if (previous?.nextCursor) wanted.set("cursor", previous.nextCursor)
      return `v1/admin/battles?${wanted}`
    },
    get<Page>
  )
  const battles = pages.data?.flatMap((page) => page.battles)
  const loadingMore =
    pages.isValidating && pages.size > (pages.data?.length ?? 0)

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Which battles"
          options={filters}
          value={written ? "written" : "all"}
          onChange={(show) => setQuery({ show: show === "all" ? show : null })}
        />
        <SearchField
          label="Search by handle"
          placeholder="Handle"
          maxLength={40}
          value={player}
          onSearch={(text) => setQuery({ player: text || null })}
        />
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
            written
              ? "Public battles with a note, a link or tags show up here."
              : "Battles of private profiles aren’t listed."
          }
        />
      ) : (
        <TableCard label="Public battles">
          <TableHeader>
            <TableRow>
              <TableHead>Battle</TableHead>
              <TableHead className="hidden md:table-cell">Player</TableHead>
              <TableHead className="hidden lg:table-cell">Played</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {battles.map((battle) => (
              <BattleRow
                key={battle.id}
                battle={battle}
                onChanged={() => pages.mutate()}
              />
            ))}
          </TableBody>
        </TableCard>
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
      // The totals of the overview change with it.
      await Promise.all([onChanged(), refresh()])
      toast.success(message, { id: "battle" })
    })

  const actions: Question[] = [
    {
      action: "Remove battle",
      title: "Remove this battle?",
      description: `It disappears from the profile and stats of @${player.handle} for good. It can’t be undone.`,
      onConfirm: () => save(() => removeBattle(battle.id), "Battle removed"),
    },
  ]
  if (note || linkUrl || tags.length > 0) {
    actions.unshift({
      action: "Remove note",
      title: "Remove the note?",
      description: `This removes the note, link and tags that @${player.handle} added. The battle stays. It can’t be undone.`,
      onConfirm: () => save(() => removeNote(battle.id), "Note removed"),
    })
  }

  return (
    <TableRow className="align-top">
      <TableCell className={`${mainCell} align-top whitespace-normal`}>
        <p>
          <Link
            href={battleHref(battle)}
            className="font-bold underline-offset-4 hover:underline"
          >
            {placeName(battle)}
          </Link>
          , {resultName(battle).toLowerCase()}
        </p>
        <p className="text-sm text-muted-foreground lg:hidden">
          <span className="md:hidden">
            <PlayerLink handle={player.handle} />,{" "}
          </span>
          {dateAndTime(battle.playedAt)}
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
      </TableCell>
      <TableCell className="hidden align-top md:table-cell">
        <PlayerLink handle={player.handle} />
      </TableCell>
      <TableCell className="hidden align-top lg:table-cell">
        {dateAndTime(battle.playedAt)}
      </TableCell>
      <TableCell className="py-1 align-top">
        <RowMenu
          label={`Actions for the battle at ${placeName(battle)} by ${player.displayName}`}
          disabled={pending}
          actions={actions}
        />
      </TableCell>
    </TableRow>
  )
}
