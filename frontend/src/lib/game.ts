import type { Named } from "@/lib/api"

/** The names of everything in the game, from the server's catalogue. */
export type Catalog = { stages: Named[]; weapons: Named[] }

export const namesOf = (items: Named[] = []) =>
  items.map((item) => item.name).sort((a, b) => a.localeCompare(b, "en"))
