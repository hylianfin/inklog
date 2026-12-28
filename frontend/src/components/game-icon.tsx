import Image from "next/image"
import { cn } from "cn"

import icons from "@/data/icons.json"

type IconKind = keyof typeof icons

const known = Object.fromEntries(
  Object.entries(icons).map(([kind, keys]) => [kind, new Set(keys)])
) as Record<IconKind, Set<string>>

/** Weapons of the older games under the key they have in Splatoon 3. */
const renamed: Record<string, string> = {
  liter3k: "liter4k",
  liter3k_custom: "liter4k_custom",
  liter3k_scope: "liter4k_scope",
  liter3k_scope_custom: "liter4k_scope_custom",
  nzap83: "nzap85",
  bamboo14mk3: "bamboo14mk1",
  promodeler_pg: "promodeler_mg",
  squiclean_g: "squiclean_a",
  heroblaster_replica: "hotblaster",
  herobrush_replica: "hokusai",
  herocharger_replica: "splatcharger",
  heromaneuver_replica: "maneuver",
  heroroller_replica: "splatroller",
  heroshelter_replica: "parashelter",
  heroslosher_replica: "bucketslosher",
  herospinner_replica: "barrelspinner",
}

/**
 * The name of the icon to use. The icons are all from Splatoon 3, so a special
 * edition from before gets the one of the weapon that it's an edition of.
 */
function iconFor(kind: IconKind, name: string) {
  if (known[kind].has(name)) return name
  if (kind !== "weapons") return null
  const base = renamed[name] ?? name.replace(/_[^_]+$/, "")
  return known.weapons.has(base) ? base : null
}

/**
 * One of hacceuee's pixel icons, from scripts/copy-icons.mjs. Give it a label
 * when no text beside it says the same. Things that are too new to have an icon
 * only show their label.
 */
export function GameIcon({
  kind,
  name,
  label,
  className,
}: {
  kind: IconKind
  /** The key that battles use for it. */
  name: string
  label?: string
  className?: string
}) {
  const icon = iconFor(kind, name)
  if (!icon) return label ? <span>{label}</span> : null
  return (
    <Image
      src={`/icons/${kind}/${icon}.png`}
      alt={label ?? ""}
      title={label}
      width={32}
      height={32}
      // They're tiny already, and drawn pixel by pixel.
      unoptimized
      className={cn("size-7 flex-none object-contain", className)}
    />
  )
}

/** Specials only come with their name, so that names their icon too. */
export const specialKey = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9+]/g, "")
