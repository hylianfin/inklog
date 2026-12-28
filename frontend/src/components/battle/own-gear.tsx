import { Ability, AbilityTile } from "@/components/battle/ability-list"
import { useBrand } from "@/components/battle/gear-brands"
import { GameIcon } from "@/components/game-icon"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import type { Account, BattlePlayer, Gear } from "@/lib/api"
import { abilityName, gearTypes } from "@/lib/gear"

type Gears = NonNullable<BattlePlayer["gears"]>

/** How the game weighs abilities: a main one is worth a bit over three extras. */
const MAIN = 10
const EXTRA = 3

export function abilityPoints(gears: Gears) {
  const points = new Map<string, number>()
  const add = (ability: string | null | undefined, amount: number) => {
    if (ability) points.set(ability, (points.get(ability) ?? 0) + amount)
  }
  for (const gear of Object.values(gears)) {
    add(gear.primary, MAIN)
    for (const ability of gear.secondary) add(ability, EXTRA)
  }
  return [...points].sort(([, a], [, b]) => b - a)
}

/** What a player who is on Inklog wore, and what it adds up to. */
export function OwnGear({
  account,
  gears,
  className,
}: {
  account: Account
  gears: Gears
  className?: string
}) {
  const points = abilityPoints(gears)
  if (points.length === 0) return null

  return (
    <Card className={className}>
      <CardContent>
        <CardTitle className="wrap-anywhere">{account.displayName}’s gear</CardTitle>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {gearTypes.map(({ value, label }) => {
            const gear = gears[value]
            return (
              gear && <Piece key={value} label={label} gear={gear} />
            )
          })}
        </ul>

        <h3 className="mt-5 text-sm text-muted-foreground">
          Ability points: {MAIN} for a main ability, {EXTRA} for each extra one
        </h3>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {points.map(([ability, total]) => (
            <li
              key={ability}
              className="flex items-center gap-1.5 rounded-md bg-foreground py-0.5 pr-2 pl-1 text-sm font-bold text-white tabular-nums"
            >
              <GameIcon
                kind="abilities"
                name={ability}
                label={abilityName(ability)}
                className="size-5.5"
              />
              {total}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function Piece({ label, gear }: { label: string; gear: Gear }) {
  const brand = useBrand(gear.name)

  return (
    <li className="rounded-lg border p-3.5">
      {gear.name && (
        <div className="mb-3">
          <p className="leading-tight font-bold">{gear.name}</p>
          <p className="text-sm text-muted-foreground">
            {[label, brand].filter(Boolean).join(", ")}
          </p>
        </div>
      )}
      <div className="flex items-center gap-2.5">
        <AbilityTile ability={gear.primary ?? null} className="size-9" />
        <div className="min-w-0">
          <h3 className="text-sm text-muted-foreground">
            {gear.name ? "Main ability" : label}
          </h3>
          <p className="leading-tight font-bold">
            {gear.primary ? abilityName(gear.primary) : "Unknown ability"}
          </p>
        </div>
      </div>
      <ul className="mt-3 grid gap-1.5 text-sm">
        {gear.secondary.map((ability, index) => (
          <li key={index}>
            <Ability ability={ability} />
          </li>
        ))}
      </ul>
    </li>
  )
}
