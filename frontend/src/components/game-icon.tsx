import Image from "next/image"
import { cn } from "cn"

import icons from "@/data/icons.json"

type IconKind = keyof typeof icons

const known = Object.fromEntries(
  Object.entries(icons).map(([kind, keys]) => [kind, new Set(keys)])
) as Record<IconKind, Set<string>>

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
  if (!known[kind].has(name)) return label ? <span>{label}</span> : null
  return (
    <Image
      src={`/icons/${kind}/${name}.png`}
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
