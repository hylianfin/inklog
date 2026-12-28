import Link from "next/link"
import { cn } from "cn"

import { BattlePicture } from "@/components/battle-picture"
import { GameIcon } from "@/components/game-icon"
import type { Battle, PublicBattle } from "@/lib/api"
import { isLoss, placeName, resultName } from "@/lib/battles"
import { CURRENT_GAME, findGame } from "@/lib/games"

/** The grid that battle cards sit in: as many columns as fit. */
export function BattleGrid({ children }: { children: React.ReactNode }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3 md:gap-4">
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
    lobby?.name,
  ]
    .filter(Boolean)
    .join(", ")

  return (
    <li
      id={battle.id}
      className="relative isolate flex aspect-5/6 flex-col justify-between gap-32 rounded-xl px-4 py-3.5 text-white"
    >
      <BattlePicture battle={battle} />

      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-bold">
            {rule && (
              <GameIcon kind="modes" name={rule.key} className="size-5.5" />
            )}
            <span className="truncate">{rule?.name ?? "No mode logged"}</span>
          </p>
          {where && <p className="truncate text-xs">{where}</p>}
        </div>
        <time
          dateTime={battle.playedAt}
          className="flex-none text-xs leading-5.5 tabular-nums"
        >
          {time}
        </time>
      </div>

      <div>
        <p
          className={cn(
            "text-3xl leading-[1.1] font-extrabold tracking-[-0.03em]",
            battle.result === "win" && "text-win",
            isLoss(battle) && "text-loss"
          )}
        >
          {resultName(battle)}
        </p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-bold">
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
                className="relative z-10 block w-fit max-w-full truncate text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-win"
              >
                {player.displayName}
              </Link>
            )}
            {note && <p className="text-sm">{note}</p>}
          </div>
          {weapon && (
            <GameIcon
              kind="weapons"
              name={weapon.key}
              label={weapon.name}
              className="size-9"
            />
          )}
        </div>
      </div>
    </li>
  )
}
