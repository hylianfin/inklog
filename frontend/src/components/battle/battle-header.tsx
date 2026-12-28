import Link from "next/link"
import { cn } from "cn"

import { BattlePicture } from "@/components/battle-picture"
import { GameIcon } from "@/components/game-icon"
import { PlayerAvatar } from "@/components/player-avatar"
import { useApi } from "@/hooks/use-api"
import type { FullBattle, Totals } from "@/lib/api"
import { killRatio } from "@/lib/battle-teams"
import { count, isLoss, percent, placeName, resultName } from "@/lib/battles"
import { dateAndTime } from "@/lib/dates"
import { CURRENT_GAME, findGame } from "@/lib/games"

/** Where it was, how it ended and what the player did in it. */
export function BattleHeader({ battle }: { battle: FullBattle }) {
  const won = battle.result === "win"
  const lost = isLoss(battle)
  const { rule, lobby, details } = battle
  const themes = [
    details.ourTeamTheme,
    details.theirTeamTheme,
    details.thirdTeamTheme,
  ].filter(Boolean)
  // A Challenge, or the sides of a Splatfest.
  const event =
    details.eventName ??
    (themes.length > 1 ? `Splatfest: ${themes.join(" vs. ")}` : null)

  return (
    <section className="relative isolate flex flex-col justify-between gap-62 rounded-xl p-5 text-white md:min-h-125 md:gap-8 md:p-7">
      <BattlePicture battle={battle} isHeader />

      <div>
        <h1 className="text-3xl font-extrabold tracking-[-0.03em] md:text-[2.5rem] md:leading-[1.1]">
          {placeName(battle)}
        </h1>
        <p className="mt-1 flex items-center gap-2 font-semibold md:mt-2.5">
          {rule && <GameIcon kind="modes" name={rule.key} className="size-6" />}
          {[
            battle.game !== CURRENT_GAME && findGame(battle.game)?.name,
            rule?.name,
            lobby?.name,
          ].filter(Boolean).join(", ") ||
            "No mode logged"}
        </p>
        {event && <p className="mt-0.5 font-bold text-win">{event}</p>}
        <time dateTime={battle.playedAt} className="mt-0.5 block">
          {dateAndTime(battle.playedAt)}
        </time>
      </div>

      <div>
        <p
          className={cn(
            "text-[3.25rem] leading-none font-extrabold tracking-[-0.04em] md:text-[4.5rem]",
            won ? "text-win" : lost ? "text-loss" : "text-white"
          )}
        >
          {resultName(battle)}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-9 gap-y-5">
          <Player player={battle.player} game={battle.game} />
          <Weapon weapon={battle.weapon} />
          <dl className="flex w-full justify-between gap-x-3 lg:ml-auto lg:w-auto lg:gap-x-7">
            <Stat label="Kills" value={battle.kill} />
            <Stat label="Assists" value={battle.assist} />
            <Stat label="Deaths" value={battle.death} />
            <Stat label="Ratio" value={killRatio(battle.kill, battle.death)} />
            <Stat label="Specials" value={battle.special} />
            <Stat label="Inked" value={battle.inked} unit="p" />
          </dl>
        </div>
      </div>
    </section>
  )
}

function Player({ player, game }: Pick<FullBattle, "player" | "game">) {
  const { data: totals } = useApi<Totals>(
    `v1/players/${player.handle}/stats/summary?game=${game}`
  )

  return (
    <div className="flex min-w-0 items-center gap-3">
      <PlayerAvatar
        name={player.displayName}
        src={player.avatarUrl ?? undefined}
      />
      <div className="min-w-0">
        <Link
          href={`/players/${player.handle}`}
          className="block truncate font-bold underline-offset-4 hover:underline focus-visible:outline-win"
        >
          {player.displayName}
        </Link>
        <p className="text-sm text-white">
          {totals
            ? `${count(totals.battles, "battle", "battles")}, ${percent(totals.winRate)} won`
            : `@${player.handle}`}
        </p>
      </div>
    </div>
  )
}

function Weapon({ weapon }: Pick<FullBattle, "weapon">) {
  if (!weapon) return null
  return (
    <div className="flex min-w-0 items-center gap-3">
      <GameIcon kind="weapons" name={weapon.key} className="size-11" />
      <div className="min-w-0">
        <p className="font-bold">{weapon.name}</p>
        {weapon.sub && weapon.special && (
          <p className="text-sm text-white">
            {weapon.sub}, {weapon.special}
          </p>
        )}
      </div>
    </div>
  )
}

function Stat({
  label,
  value,
  unit,
}: {
  label: string
  value: number | string | null
  unit?: string
}) {
  if (value === null) return null
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-white md:text-sm">{label}</dt>
      <dd className="text-lg font-extrabold tabular-nums md:text-2xl">
        {value.toLocaleString("en-US")}
        {unit}
      </dd>
    </div>
  )
}
