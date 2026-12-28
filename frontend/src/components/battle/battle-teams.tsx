import Link from "next/link"
import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"

import { Ability, GearIcons } from "@/components/battle/ability-list"
import { useBrand } from "@/components/battle/gear-brands"
import { GameIcon, specialKey } from "@/components/game-icon"
import { PlayerAvatar } from "@/components/player-avatar"
import { splashtagHref } from "@/components/players/seen-players"
import { Card } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import type { BattlePlayer, Gear } from "@/lib/api"
import { killRatio, type Team, teamTotal, textOn } from "@/lib/battle-teams"
import { abilityName, gearTypes } from "@/lib/gear"

const number = (value: number | null) => value?.toLocaleString("en-US") ?? "–"

/** Both teams, or all three of a Tricolor battle, with everyone's gear. */
export function BattleTeams({ teams }: { teams: Team[] }) {
  const namesHidden = teams.some(({ players }) =>
    players.some(({ name, account }) => !name && !account)
  )

  return (
    <div className="grid items-start gap-3 md:gap-4 xl:grid-cols-2">
      {teams.map(
        (team) =>
          team.players.length > 0 && <TeamCard key={team.key} team={team} />
      )}
      <IconNames teams={teams} />
      {namesHidden && (
        <p className="text-sm text-muted-foreground xl:col-span-2">
          Players without a public Inklog profile are only named to whoever
          uploaded the battle.
        </p>
      )}
    </div>
  )
}

function TeamCard({ team }: { team: Team }) {
  const inked = team.inked ?? teamTotal(team, "inked")

  return (
    <Card className="gap-0 py-0 md:py-0">
      <div
        className="flex items-center justify-between gap-4 bg-secondary px-4 py-3 md:px-5"
        style={
          team.color
            ? { backgroundColor: team.color, color: textOn(team.color) }
            : undefined
        }
      >
        <h2 className="truncate text-lg font-bold">{team.name}</h2>
        <p className="flex-none text-sm font-semibold tabular-nums">
          <span className="max-sm:hidden">
            {number(teamTotal(team, "kill"))} kills,{" "}
            {number(teamTotal(team, "death"))} deaths
            {inked !== null && ", "}
          </span>
          {inked !== null && `${number(inked)}p inked`}
        </p>
      </div>
      <ul>
        {team.players.map((player, index) => (
          <PlayerRow key={index} player={player} />
        ))}
      </ul>
    </Card>
  )
}

function PlayerRow({ player }: { player: BattlePlayer }) {
  const { weapon, gears } = player

  return (
    <li
      className={cn(
        "border-t px-4 py-3.5 first:border-t-0 md:px-5",
        player.isMe && "bg-accent"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <div className="flex min-w-0 flex-[1_1_200px] items-center gap-2.5">
          {weapon && (
            <GameIcon kind="weapons" name={weapon.key} className="size-10" />
          )}
          <div className="min-w-0">
            <h3 className="leading-tight font-bold">
              {weapon?.name ?? "Unknown weapon"}
            </h3>
            <PlayerName player={player} />
          </div>
        </div>
        <dl className="grid grow basis-76 grid-cols-[repeat(5,1fr)_1.45fr] text-right sm:grow-0">
          <Stat label="Inked">{number(player.inked)}</Stat>
          <Stat label="Kills">{number(player.kill)}</Stat>
          <Stat label="Assists">{number(player.assist)}</Stat>
          <Stat label="Deaths">{number(player.death)}</Stat>
          <Stat label="Ratio">
            {killRatio(player.kill, player.death) ?? "–"}
          </Stat>
          <Stat label="Specials">
            <span className="flex items-center justify-end gap-1">
              {weapon?.special && (
                <GameIcon
                  kind="specials"
                  name={specialKey(weapon.special)}
                  label={weapon.special}
                  className="size-5"
                />
              )}
              {number(player.special)}
            </span>
          </Stat>
        </dl>
      </div>
      {gears && (
        <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2">
          {gearTypes.map(({ value, label }) => {
            const gear = gears[value]
            return gear && <WornGear key={value} label={label} gear={gear} />
          })}
        </ul>
      )}
    </li>
  )
}

/** A piece of gear: what it was, if that's known, and its abilities. */
function WornGear({ label, gear }: { label: string; gear: Gear }) {
  const brand = useBrand(gear.name)

  return (
    <li className={cn("min-w-0", gear.name && "flex-[1_1_150px]")}>
      {gear.name && (
        <p className="mb-1 text-sm leading-tight">
          <span className="font-semibold">{gear.name}</span>
          {brand && (
            <span className="block text-xs text-muted-foreground">{brand}</span>
          )}
        </p>
      )}
      <ul className="w-fit">
        <GearIcons label={label} gear={gear} />
      </ul>
    </li>
  )
}

/** Links to whoever is on Inklog. Others only have a name for the uploader. */
function PlayerName({
  player: { account, name, number: tag, disconnected },
}: {
  player: BattlePlayer
}) {
  const linkStyles = "truncate underline-offset-4 hover:underline"

  return (
    <div className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
      {account ? (
        <>
          <PlayerAvatar
            name={account.displayName}
            src={account.avatarUrl ?? undefined}
            className="size-5 rounded-sm"
            initialClassName="text-xs"
          />
          <Link
            href={`/players/${account.handle}`}
            className={cn(linkStyles, "font-semibold text-primary")}
          >
            {account.displayName}
          </Link>
        </>
      ) : name && tag ? (
        <Link href={splashtagHref({ name, number: tag })} className={linkStyles}>
          {name}
        </Link>
      ) : (
        name && <span className="truncate">{name}</span>
      )}
      {disconnected && (
        <span className="flex-none font-semibold text-destructive">
          Disconnected
        </span>
      )}
    </div>
  )
}

function Stat({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-bold tabular-nums">{children}</dd>
    </div>
  )
}

/** For phones, where nothing says what an icon means when you point at it. */
function IconNames({ teams }: { teams: Team[] }) {
  const abilities = new Set(
    teams
      .flatMap(({ players }) => players)
      .flatMap(({ gears }) => Object.values(gears ?? {}))
      .flatMap((gear) => [gear.primary, ...gear.secondary])
      .flatMap((ability) => ability ?? [])
  )
  if (abilities.size === 0) return null

  return (
    <Collapsible className="rounded-xl bg-card xl:col-span-2">
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-1.5 px-4 py-3 font-semibold text-primary md:px-5">
        What the ability icons mean
        <ChevronDownIcon
          aria-hidden="true"
          className="size-4 transition-transform group-data-panel-open:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-1.5 px-4 pb-4 text-sm md:px-5">
          {[...abilities]
            .sort((a, b) => abilityName(a).localeCompare(abilityName(b)))
            .map((ability) => (
              <li key={ability}>
                <Ability ability={ability} />
              </li>
            ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
