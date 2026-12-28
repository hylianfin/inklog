import { cn } from "cn"

import { GameIcon } from "@/components/game-icon"
import type { Gear } from "@/lib/api"
import { abilityName } from "@/lib/gear"

/** An ability as its icon and its name. */
export function Ability({
  ability,
}: {
  /** Null for a slot that is locked or empty. */
  ability: string | null
}) {
  return (
    <span className="flex items-center gap-2">
      <AbilityTile ability={ability} className="size-4.5" />
      {ability ? abilityName(ability) : "Empty slot"}
    </span>
  )
}

/** Just the icon, on the dark tile that it needs to be seen well. */
export function AbilityTile({
  ability,
  className,
}: {
  ability: string | null
  className?: string
}) {
  return (
    <span className="flex-none rounded-md bg-foreground p-0.5">
      <GameIcon
        kind="abilities"
        name={ability ?? "unknown"}
        className={className}
      />
    </span>
  )
}

/** A piece of gear as icons: the main ability, and the extra ones smaller. */
export function GearIcons({ label, gear }: { label: string; gear: Gear }) {
  return (
    <li className="flex items-center gap-0.5 rounded-md bg-foreground px-1 py-0.5 text-xs text-white">
      <span className="sr-only">{label}: </span>
      <AbilityIcon ability={gear.primary} className="size-6" />
      {gear.secondary.map((ability, index) => (
        <AbilityIcon key={index} ability={ability} />
      ))}
    </li>
  )
}

function AbilityIcon({
  ability,
  className,
}: {
  ability?: string | null
  className?: string
}) {
  return (
    <GameIcon
      kind="abilities"
      name={ability ?? "unknown"}
      label={ability ? abilityName(ability) : "Empty slot"}
      className={cn("size-4.5", className)}
    />
  )
}
