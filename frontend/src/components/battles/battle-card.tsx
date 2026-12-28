import Link from "next/link"
import { cn } from "cn"

import { InkSplat } from "@/components/ink"
import { PlayerAvatar } from "@/components/player-avatar"
import type { Battle, PublicBattle } from "@/lib/api"
import { isLoss, placeName, resultName } from "@/lib/battles"

/** The grid that battle cards sit in: as many columns as fit. */
export function BattleGrid({ children }: { children: React.ReactNode }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3 md:gap-4">
      {children}
    </ul>
  )
}

/** A battle as a small scoreboard. Give it a player when it isn't your own. */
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
  return (
    <li
      id={battle.id}
      className="relative flex flex-col overflow-hidden rounded-xl bg-card"
    >
      <Scoreboard battle={battle} time={time} />

      <div className="flex flex-1 items-start gap-3 p-4">
        {player && (
          <PlayerAvatar
            name={player.displayName}
            src={player.avatarUrl ?? undefined}
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">
            {href ? (
              // Stretched over the whole card.
              <Link
                href={href}
                className="underline-offset-4 after:absolute after:inset-0 hover:underline"
              >
                {placeName(battle)}
              </Link>
            ) : (
              placeName(battle)
            )}
          </p>
          <p className="flex justify-between gap-3 text-sm text-muted-foreground">
            <span className="truncate">
              {battle.weapon?.name ?? "No weapon logged"}
            </span>
            {battle.inked !== null && (
              <span className="flex-none tabular-nums">
                {battle.inked.toLocaleString("en-US")}p
              </span>
            )}
          </p>
          {player && (
            <Link
              href={`/players/${player.handle}`}
              className="relative z-10 mt-0.5 block w-fit max-w-full truncate font-semibold text-primary underline-offset-4 hover:underline"
            >
              {player.displayName}
            </Link>
          )}
          {note && (
            <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>
          )}
        </div>
      </div>
    </li>
  )
}

function Scoreboard({ battle, time }: { battle: Battle; time: string }) {
  const won = battle.result === "win"
  const lost = isLoss(battle)

  return (
    <div className="relative isolate flex h-40 flex-col justify-between overflow-hidden bg-foreground p-4 text-white">
      <InkSplat
        turn={turnFor(battle.id)}
        className={cn(
          "absolute -top-8 -right-8 -z-10 size-33",
          won ? "text-win" : lost ? "text-primary" : "text-white/15"
        )}
      />

      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="truncate font-bold">
            {battle.rule?.name ?? "No mode logged"}
          </p>
          <time
            dateTime={battle.playedAt}
            className="flex-none rounded-md bg-foreground/85 px-2 py-0.5 text-xs font-semibold tabular-nums"
          >
            {time}
          </time>
        </div>
        {battle.lobby && (
          <p className="truncate text-sm text-white/75">{battle.lobby.name}</p>
        )}
      </div>

      <div>
        <p
          className={cn(
            "flex items-baseline gap-2 text-3xl font-extrabold tracking-[-0.03em]",
            won ? "text-win" : lost ? "text-loss" : "text-white"
          )}
        >
          {resultName(battle)}
          {battle.knockout && (
            <span className="rounded-md bg-foreground/85 px-2 py-0.5 text-xs font-bold tracking-normal text-white">
              Knockout
            </span>
          )}
        </p>
        <KillsAndDeaths kills={battle.kill} deaths={battle.death} />
      </div>
    </div>
  )
}

/** Two halves that share the bar by size, like the score bar in the game. */
function KillsAndDeaths({
  kills,
  deaths,
}: {
  kills: number | null
  deaths: number | null
}) {
  if (kills === null || deaths === null) {
    return (
      <p className="mt-2 flex h-7 items-center text-sm text-white/75">
        No kills or deaths logged
      </p>
    )
  }

  // Both sides keep room for their label, however lopsided the battle was.
  return (
    <p className="mt-2 flex h-7 gap-[3px] text-sm font-bold whitespace-nowrap tabular-nums">
      <span
        className="flex min-w-19 items-center rounded-l-[7px] rounded-r-[2px] bg-win px-2.5 text-win-foreground"
        style={{ flex: `${kills || 1} 1 0` }}
      >
        {kills} {kills === 1 ? "kill" : "kills"}
      </span>
      <span
        className="flex min-w-21 items-center justify-end rounded-l-[2px] rounded-r-[7px] bg-primary px-2.5 text-primary-foreground"
        style={{ flex: `${deaths || 1} 1 0` }}
      >
        {deaths} {deaths === 1 ? "death" : "deaths"}
      </span>
    </p>
  )
}

/** The same battle always gets the same turn, so its splat never jumps. */
const turnFor = (id: string) =>
  [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 360
