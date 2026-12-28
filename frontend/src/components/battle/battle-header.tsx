import Link from "next/link"
import { cn } from "cn"

import { GameIcon } from "@/components/game-icon"
import { InkSplat } from "@/components/ink"
import { PlayerAvatar } from "@/components/player-avatar"
import { useApi } from "@/hooks/use-api"
import type { FullBattle, Totals } from "@/lib/api"
import { killRatio, type Team, teamsOf } from "@/lib/battle-teams"
import {
  count,
  isLoss,
  percent,
  placeName,
  resultName,
} from "@/lib/battles"
import { dateAndTime } from "@/lib/dates"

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
    <section className="relative isolate overflow-hidden rounded-xl bg-foreground p-5 text-white md:p-7">
      <InkSplat
        turn={35}
        className={cn(
          // Small enough to end above the score.
          "absolute -top-18 -right-22 -z-10 size-44 md:-top-20 md:-right-12 md:size-66",
          won ? "text-win" : lost ? "text-primary" : "text-white/15"
        )}
      />

      <h1 className="max-w-[72%] text-2xl font-extrabold tracking-[-0.03em] md:text-4xl">
        {placeName(battle)}
      </h1>
      <p className="mt-1 flex max-w-[78%] items-center gap-2 text-white/80">
        {rule && <GameIcon kind="modes" name={rule.key} className="size-6" />}
        {[rule?.name, lobby?.name].filter(Boolean).join(", ") ||
          "No mode logged"}
      </p>
      {event && <p className="mt-0.5 font-bold text-win">{event}</p>}
      <time dateTime={battle.playedAt} className="mt-0.5 block text-white/80">
        {dateAndTime(battle.playedAt)}
      </time>

      <p
        className={cn(
          "mt-6 flex flex-wrap items-center gap-x-3 text-[2.75rem] leading-[1.1] font-extrabold tracking-[-0.03em] md:text-[3.5rem]",
          won ? "text-win" : lost ? "text-loss" : "text-white"
        )}
      >
        {resultName(battle)}
        {battle.knockout && (
          <span className="rounded-md bg-white/15 px-2.5 py-1 text-sm leading-normal font-bold tracking-normal text-white">
            Knockout
          </span>
        )}
      </p>

      <Score battle={battle} />

      <div className="mt-6 flex flex-wrap items-center gap-x-9 gap-y-5 border-t border-white/15 pt-5">
        <Player player={battle.player} />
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
    </section>
  )
}

function Player({ player }: Pick<FullBattle, "player">) {
  const { data: totals } = useApi<Totals>(
    `v1/players/${player.handle}/stats/summary`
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
        <p className="text-sm text-white/75">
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
          <p className="text-sm text-white/75">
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
      <dt className="text-xs text-white/75 md:text-sm">{label}</dt>
      <dd className="text-lg font-extrabold tabular-nums md:text-2xl">
        {value.toLocaleString("en-US")}
        {unit}
      </dd>
    </div>
  )
}

/** What each team ended on, as a bar in the ink they played with. */
function Score({ battle }: { battle: FullBattle }) {
  const teams = teamsOf(battle).filter(
    (team): team is Team & { score: number } => team.score !== undefined
  )
  if (teams.length < 2) return null
  const isTurf = battle.details.ourTeamPercent !== undefined

  return (
    <div className="mt-5">
      <dl className="flex justify-between gap-4">
        {teams.map((team, index) => (
          <div
            key={team.key}
            className={cn("min-w-0", index === teams.length - 1 && "text-right")}
          >
            <dt className="truncate text-sm text-white/80">{team.name}</dt>
            <dd className="text-2xl font-extrabold tabular-nums">
              {team.score}
              {isTurf && "%"}
            </dd>
          </div>
        ))}
      </dl>
      <div aria-hidden="true" className="mt-2 flex h-4 gap-[3px]">
        {teams.map((team) => (
          <span
            key={team.key}
            // A thin white edge, because some ink is nearly as dark as the card.
            className="min-w-2 rounded-[4px] bg-white/40 inset-ring inset-ring-white/35 first:rounded-l-lg last:rounded-r-lg"
            style={{ flex: `${team.score} 1 0`, backgroundColor: team.color }}
          />
        ))}
      </div>
    </div>
  )
}
