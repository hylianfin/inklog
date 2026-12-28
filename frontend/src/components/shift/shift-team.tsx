import { cn } from "cn"

import { GameIcon, specialKey } from "@/components/game-icon"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import type { FullShift, ShiftPlayer } from "@/lib/api"

const number = (value: number | null) => value?.toLocaleString("en-US") ?? "–"

/** Everyone who worked the shift, with what they had and what they did. */
export function ShiftTeam({ shift }: { shift: FullShift }) {
  const { players, teamGoldenEggs, teamPowerEggs } = shift
  if (players.length === 0) return null
  const namesHidden = players.some(({ name }) => !name)

  return (
    <div>
      <Card className="gap-0 pb-0 md:pb-0">
        <CardContent className="flex flex-wrap items-baseline justify-between gap-x-4 pb-4">
          <CardTitle>The team</CardTitle>
          {teamGoldenEggs !== null && (
            <p className="text-sm text-muted-foreground tabular-nums">
              {number(teamGoldenEggs)} golden eggs
              {teamPowerEggs !== null &&
                `, ${number(teamPowerEggs)} power eggs`}
            </p>
          )}
        </CardContent>
        <ul>
          {players.map((player, index) => (
            <PlayerRow
              key={index}
              player={player}
              name={
                player.name ??
                (player.isMe ? shift.player.displayName : "Teammate")
              }
            />
          ))}
        </ul>
      </Card>
      {namesHidden && (
        <p className="mt-2 text-sm text-muted-foreground">
          Teammates are only named to whoever uploaded the shift.
        </p>
      )}
    </div>
  )
}

function PlayerRow({ player, name }: { player: ShiftPlayer; name: string }) {
  const { special, weapons } = player

  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-6 gap-y-3 border-t px-4 py-3.5 md:px-7",
        player.isMe && "bg-accent"
      )}
    >
      <div className="min-w-0 flex-[1_1_170px]">
        <h3 className="truncate leading-tight font-bold">{name}</h3>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          {player.disconnected ? "Disconnected" : special?.name}
          {!player.disconnected && special && (
            <GameIcon
              kind="specials"
              name={specialKey(special.name)}
              className="size-4.5"
            />
          )}
        </p>
      </div>
      {weapons.length > 0 && (
        <ul
          aria-label="Weapons, wave by wave"
          className="flex flex-[1_1_150px] flex-wrap items-center gap-1.5 text-sm"
        >
          {weapons.map((weapon, index) => (
            <li key={index}>
              {weapon ? (
                <GameIcon
                  kind="weapons"
                  name={weapon.key}
                  label={weapon.name}
                  className="size-8"
                />
              ) : (
                <span
                  title="Random weapon"
                  className="grid size-8 place-items-center rounded-full bg-secondary font-bold"
                >
                  <span aria-hidden="true">?</span>
                  <span className="sr-only">Random weapon</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <dl className="grid flex-[1_1_300px] grid-cols-3 gap-y-2 sm:flex-[2_1_440px] sm:grid-cols-6 sm:text-right">
        <Stat label="Golden eggs">{number(player.goldenEggs)}</Stat>
        <Stat label="Assists">{number(player.goldenAssist)}</Stat>
        <Stat label="Power eggs">{number(player.powerEggs)}</Stat>
        <Stat label="Bosses">{number(player.bossesDefeated)}</Stat>
        <Stat label="Rescues">{number(player.rescues)}</Stat>
        <Stat label="Deaths">{number(player.rescued)}</Stat>
      </dl>
    </li>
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
