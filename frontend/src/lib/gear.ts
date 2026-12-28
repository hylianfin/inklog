import abilities from "@/data/gear/abilities.json"

export const gearTypes = [
  { value: "headgear", label: "Headgear" },
  { value: "clothing", label: "Clothing" },
  { value: "shoes", label: "Shoes" },
] as const

/** Those that were gone, or renamed, by Splatoon 3. */
const olderAbilities: Record<string, string> = {
  bomb_defense_up: "Bomb Defense Up",
  bomb_defense_up_dx: "Bomb Defense Up DX",
  bomb_range_up: "Bomb Range Up",
  bomb_sniffer: "Bomb Sniffer",
  cold_blooded: "Cold-Blooded",
  damage_up: "Damage Up",
  defense_up: "Defense Up",
  main_power_up: "Main Power Up",
  recon: "Recon",
  special_duration_up: "Special Duration Up",
}

/** The name for an ability's key, or the key itself for one that's too new. */
export const abilityName = (key: string) =>
  (abilities as Record<string, string>)[key] ??
  olderAbilities[key] ??
  key.replaceAll("_", " ")
