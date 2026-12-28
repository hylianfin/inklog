import Link from "next/link"
import { cn } from "cn"

import { BattlePicture } from "@/components/battle-picture"
import { GameIcon } from "@/components/game-icon"
import type { Battle, PublicBattle } from "@/lib/api"
import { isLoss, placeName, resultName } from "@/lib/battles"
import { CURRENT_GAME, findGame } from "@/lib/games"

/** The grid that battle cards sit in: as many columns as fit. */
export function BattleGrid({
  isRow = false,
  children,
}: {
  /** Only as many as fit next to each other, or two rows on phones. */
  isRow?: boolean
  children: React.ReactNode
}) {
  return (
    <ul
      className={cn(
        "grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3 md:grid-cols-[repeat(auto-fill,minmax(210px,1fr))] md:gap-4",
        isRow &&
          "max-xl:[&>li:nth-child(n+5)]:hidden md:max-lg:[&>li:nth-child(4)]:hidden"
      )}
    >
      {children}
    </ul>
  )
}

/**
 * A battle as one picture, with how it was decided in the middle. Give it a
 * player when it isn't your own.
 */
export function BattleCard({
  battle,
  player,
  href,
  time,
  note,
}: {
  battle: Battle
  player?: PublicBattle["player"]
  /** Its page. Battles found through someone's Splashtag don't have one. */
  href?: string
  /** How the time reads, such as "8 min ago" or "20:24". */
  time: string
  note?: string
}) {
  const { rule, lobby, weapon } = battle
  const where = [
    battle.game !== CURRENT_GAME && findGame(battle.game)?.name,
    lobby && shortLobby(lobby.name),
  ]
    .filter(Boolean)
    .join(", ")

  return (
    <li
      id={battle.id}
      className="relative isolate flex aspect-5/6 flex-col justify-between gap-20 rounded-xl px-3 py-2.5 text-white md:px-3.5 md:py-3"
    >
      <BattlePicture battle={battle} />

      <div>
        <p className="flex items-center gap-1.5 text-sm font-bold md:text-base">
          {rule && <GameIcon kind="modes" name={rule.key} className="size-5" />}
          <span className="truncate">{rule?.name ?? "No mode logged"}</span>
        </p>
        <div className="flex justify-between gap-2 text-xs">
          {where && <p className="truncate">{where}</p>}
          <time dateTime={battle.playedAt} className="flex-none tabular-nums">
            {time}
          </time>
        </div>
      </div>

      <div>
        <div className="flex items-end justify-between gap-2">
          <p
            className={cn(
              "text-2xl leading-[1.1] font-extrabold tracking-[-0.03em]",
              battle.result === "win" && "text-win",
              isLoss(battle) && "text-loss"
            )}
          >
            {resultName(battle)}
          </p>
          {weapon && (
            <GameIcon
              kind="weapons"
              name={weapon.key}
              label={weapon.name}
              className="size-7 md:size-8"
            />
          )}
        </div>
        <p className="mt-0.5 truncate text-sm font-bold">
          {href ? (
            // Stretched over the whole card.
            <Link
              href={href}
              className="underline-offset-4 after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring"
            >
              {placeName(battle)}
            </Link>
          ) : (
            placeName(battle)
          )}
        </p>
        {player && (
          <Link
            href={`/players/${player.handle}`}
            className="relative z-10 block w-fit max-w-full truncate text-xs font-semibold underline-offset-4 hover:underline focus-visible:outline-win"
          >
            {player.displayName}
          </Link>
        )}
        {note && <p className="text-xs">{note}</p>}
      </div>
    </li>
  )
}

/** "Anarchy Battle (Series)" has to fit on a card, as "Anarchy Series". */
const shortLobby = (name: string) =>
  name.replace(/^(\w+)(?: Battle)? \((.+)\)$/, "$1 $2")
