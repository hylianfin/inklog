import abilities from "@/data/gear/abilities.json"

export const gearTypes = [
  { value: "headgear", label: "Headgear" },
  { value: "clothing", label: "Clothing" },
  { value: "shoes", label: "Shoes" },
] as const

/** The name for an ability's key, or the key itself for one that's too new. */
export const abilityName = (key: string) =>
  (abilities as Record<string, string>)[key] ?? key.replaceAll("_", " ")
