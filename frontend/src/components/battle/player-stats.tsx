"use client"

import * as React from "react"
import { cn } from "cn"

import { abilityPoints } from "@/components/battle/own-gear"
import { FilterTabs } from "@/components/filters"
import { GameIcon, specialKey } from "@/components/game-icon"
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card"
import type { BattlePlayer, FullBattle } from "@/lib/api"
import {
  battleSeconds,
  killRatio,
  type Team,
  teamsOf,
  teamTotal,
} from "@/lib/battle-teams"
import { count } from "@/lib/battles"
import { abilityName } from "@/lib/gear"

type Row = { player: BattlePlayer; team: Team }

type Stat = {
  value: string
  label: string
  /** What the number means, shown above the players. */
  about: string
  of: (row: Row) => number | null
  format?: (value: number) => string
  /** What puts the number in context. */
  detail: (row: Row, minutes: number | null) => (string | null)[]
}

const whole = (value: number) => value.toLocaleString("en-US")
const percent = (value: number) => `${Math.round(value * 100)}%`

const perMinute = (value: number | null, minutes: number | null, digits = 1) =>
  value !== null && minutes
    ? `${(value / minutes).toFixed(digits)} a minute`
    : null

function share({ player, team }: Row, stat: "kill" | "death" | "special" | "inked") {
  const total = teamTotal(team, stat)
  const value = player[stat]
  // Alone in a team, it's always all of it.
  return total && value !== null && team.players.length > 1
    ? `${percent(value / total)} of the team’s`
    : null
}

const stats: Stat[] = [
  {
    value: "kill",
    label: "Kills",
    about: "Splats, without assists.",
    of: ({ player }) => player.kill,
    detail: (row, minutes) => [
      share(row, "kill"),
      perMinute(row.player.kill, minutes),
    ],
  },
  {
    value: "part",
    label: "Teamfights",
    about: "How many of the team’s kills a player had a part in, with a kill or an assist.",
    of: ({ player, team }) => {
      const total = teamTotal(team, "kill")
      if (!total || player.kill === null || player.assist === null) return null
      return Math.min(1, (player.kill + player.assist) / total)
    },
    format: percent,
    detail: ({ player }) => [count(player.kill ?? 0, "kill", "kills"), count(player.assist ?? 0, "assist", "assists")],
  },
  {
    value: "death",
    label: "Deaths",
    about: "How often a player was splatted.",
    of: ({ player }) => player.death,
    detail: (row, minutes) => [
      share(row, "death"),
      row.player.death && minutes
        ? `one every ${Math.round((minutes * 60) / row.player.death)} s`
        : null,
    ],
  },
  {
    value: "ratio",
    label: "Ratio",
    about: "Kills for each death.",
    of: ({ player }) => {
      const ratio = killRatio(player.kill, player.death)
      return ratio === null ? null : Number(ratio)
    },
    format: (value) => value.toFixed(2),
    detail: ({ player }) => [count(player.kill ?? 0, "kill", "kills"), count(player.death ?? 0, "death", "deaths")],
  },
  {
    value: "special",
    label: "Specials",
    about: "How often a player used their special weapon.",
    of: ({ player }) => player.special,
    detail: (row, minutes) => [
      row.player.weapon?.special ?? null,
      share(row, "special"),
      perMinute(row.player.special, minutes),
    ],
  },
  {
    value: "inked",
    label: "Ink",
    about: "Points of ground inked.",
    of: ({ player }) => player.inked,
    format: (value) => `${whole(value)}p`,
    detail: (row, minutes) => [
      share(row, "inked"),
      minutes && row.player.inked !== null
        ? `${whole(Math.round(row.player.inked / minutes))}p a minute`
        : null,
    ],
  },
]
const GEAR = "gear"

// Fixed for each side: the game's own ink colours can be too close to tell
// apart, or too light to see.
const barColors = {
  our: "bg-chart-2",
  their: "bg-chart-1",
  third: "bg-foreground",
}

const nameOf = ({ account, name, weapon, isMe }: BattlePlayer) =>
  account?.displayName ?? name ?? weapon?.name ?? (isMe ? "You" : "Unknown player")

/** Everyone in a battle side by side, one statistic at a time. */
export function PlayerStats({ battle }: { battle: FullBattle }) {
  const [chosen, setChosen] = React.useState("kill")
  const teams = teamsOf(battle).filter(({ players }) => players.length > 0)
  const rows = teams.flatMap((team) =>
    team.players.map((player) => ({ player, team }))
  )
  const seconds = battleSeconds(battle)

  const available = stats.filter((stat) =>
    rows.some((row) => stat.of(row) !== null)
  )
  const hasGear = rows.some(({ player }) => player.gears)
  const tabs = [
    ...available.map(({ value, label }) => ({ value, label })),
    ...(hasGear ? [{ value: GEAR, label: "Gear" }] : []),
  ]
  if (tabs.length === 0) return null

  const shown = tabs.some(({ value }) => value === chosen)
    ? chosen
    : tabs[0].value
  const stat = available.find(({ value }) => value === shown)

  return (
    <Card role="region" aria-labelledby="player-stats-title">
      <CardContent>
        <CardTitle id="player-stats-title">Player statistics</CardTitle>
        <CardDescription className="mt-0.5">
          {stat?.about ??
            "What each player’s gear adds up to: 10 points for a main ability, 3 for each extra one."}
        </CardDescription>
        <div className="-mx-1 mt-4 overflow-x-auto px-1 pb-1">
          <FilterTabs
            label="Statistic"
            options={tabs}
            value={shown}
            onChange={setChosen}
          />
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {teams.map((team) => (
            <li key={team.key} className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className={cn("size-3 flex-none rounded-sm", barColors[team.key])}
              />
              <span className="truncate">{team.name}</span>
            </li>
          ))}
        </ul>
        {stat ? (
          <Ranking rows={rows} stat={stat} minutes={seconds && seconds / 60} />
        ) : (
          <GearPoints rows={rows} />
        )}
      </CardContent>
    </Card>
  )
}

function Ranking({
  rows,
  stat,
  minutes,
}: {
  rows: Row[]
  stat: Stat
  minutes: number | null
}) {
  const ranked = rows
    .map((row) => ({ row, value: stat.of(row) }))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
  const most = Math.max(...ranked.map(({ value }) => value ?? 0))
  const format = stat.format ?? whole

  return (
    <ol className="mt-3">
      {ranked.map(({ row, value }) => (
        <PlayerLine key={rows.indexOf(row)} row={row}>
          <div className="flex items-center gap-3">
            <div className="h-3 min-w-0 flex-1">
              <div
                className={cn(
                  "h-full rounded-r-sm",
                  barColors[row.team.key]
                )}
                style={{ width: `${most ? ((value ?? 0) / most) * 100 : 0}%` }}
              />
            </div>
            <p className="w-16 flex-none text-right text-lg leading-none font-bold tabular-nums">
              {value === null ? "–" : format(value)}
            </p>
          </div>
          {value !== null && (
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">
              {stat.detail(row, minutes).filter(Boolean).join(", ")}
            </p>
          )}
        </PlayerLine>
      ))}
    </ol>
  )
}

function GearPoints({ rows }: { rows: Row[] }) {
  return (
    <ul className="mt-3">
      {rows.map((row, index) => {
        const points = abilityPoints(row.player.gears ?? {})
        return (
          <PlayerLine key={index} row={row}>
            {points.length === 0 ? (
              <p className="text-sm text-muted-foreground">Not saved</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {points.map(([ability, total]) => (
                  <li
                    key={ability}
                    className="flex items-center gap-1 rounded-md bg-foreground py-0.5 pr-2 pl-1 text-sm font-bold text-white tabular-nums"
                  >
                    <GameIcon
                      kind="abilities"
                      name={ability}
                      label={abilityName(ability)}
                      className="size-5"
                    />
                    {total}
                  </li>
                ))}
              </ul>
            )}
          </PlayerLine>
        )
      })}
    </ul>
  )
}

function PlayerLine({
  row: { player, team },
  children,
}: {
  row: Row
  children: React.ReactNode
}) {
  const { weapon } = player
  const name = nameOf(player)

  return (
    <li
      className={cn(
        "grid items-center gap-x-5 gap-y-2 border-t py-3 first:border-t-0 sm:grid-cols-[230px_minmax(0,1fr)]",
        player.isMe && "-mx-3 rounded-lg border-transparent bg-accent px-3"
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className={cn("h-9 w-1 flex-none rounded-full", barColors[team.key])}
        />
        {weapon && (
          <GameIcon kind="weapons" name={weapon.key} className="size-9" />
        )}
        <div className="min-w-0">
          <p className="truncate leading-tight font-bold">{name}</p>
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <span className="sr-only">{team.name}, </span>
            <span className="truncate">
              {player.disconnected
                ? "Disconnected"
                : weapon && weapon.name !== name
                  ? weapon.name
                  : (weapon?.special ?? "")}
            </span>
            {weapon?.special && (
              <GameIcon
                kind="specials"
                name={specialKey(weapon.special)}
                label={weapon.special}
                className="size-4.5"
              />
            )}
          </p>
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </li>
  )
}
