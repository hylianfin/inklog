// Refreshes src/data/gear from public lists: npm run gear:sync
// Battle pages get the names of brands and abilities from it. Run it after a
// game update that adds gear. It only takes facts, and no pictures: those are
// Nintendo's.
//
// The gear comes from https://github.com/Leanny/splat3, and the keys of the
// abilities from stat.ink, because battles use those.
import { writeFile } from "node:fs/promises"

const STATINK = "https://stat.ink/api"
const SPLAT3 = "https://raw.githubusercontent.com/Leanny/splat3/main/data"

async function load(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} for ${url}`)
  return response.json()
}

const english = (item) => item?.name.en_US

/** Every ability, by the key that battles use too. */
const abilities = {}

async function splatoon3() {
  const known = await load(`${STATINK}/v3/ability`)
  const keys = new Map(known.map((item) => [english(item), item.key]))
  for (const item of known) abilities[item.key] = english(item)

  const version = String(await load(`${SPLAT3}/mush/latest`))
  const [names, { Traits: traits }, ...lists] = await Promise.all([
    load(`${SPLAT3}/language/USen.json`),
    load(
      `${SPLAT3}/parameter/${version}/misc/spl__BrandTraitsParam.spl__BrandTraitsParam.json`
    ),
    ...["Head", "Clothes", "Shoes"].map((part) =>
      load(`${SPLAT3}/mush/${version}/GearInfo${part}.json`)
    ),
  ])
  const abilityKey = (id) => {
    const name = names["CommonMsg/Gear/GearPowerName"][id]
    if (name && !keys.has(name)) throw new Error(`Unknown ability ${name}`)
    return keys.get(name)
  }

  const brands = {}
  const gear = lists.flatMap((list, index) => {
    const part = ["Head", "Clothes", "Shoes"][index]
    return (
      list
        // Suits of the story mode and Salmon Run, and leftovers without a name.
        .filter((item) => item.HowToGet !== "Impossible")
        .map((item) => {
          const brand = names["CommonMsg/Gear/GearBrandName"][item.Brand]
          const name =
            names[`CommonMsg/Gear/GearName_${part}`][item.__RowId.slice(4)]
          const ability = abilityKey(item.Skill)
          if (!brand || !name || !ability) {
            throw new Error(`${item.__RowId} is missing something`)
          }
          const key = brand.toLowerCase().replace(/[^a-z]+/g, "_")
          // Rewards from Salmon Run shifts get a random ability, and the list
          // names a stand-in. Those bought with fish scales ("Uroko") don't.
          const random = brand === "Grizzco" && item.HowToGet !== "Uroko"
          const { UsualGearSkill, UnusualGearSkill } = traits[item.Brand]
          const likely = abilityKey(UsualGearSkill)
          const unlikely = abilityKey(UnusualGearSkill)
          brands[key] = {
            name: brand,
            ...(likely && { likely }),
            ...(unlikely && { unlikely }),
          }
          return {
            name,
            type: ["headgear", "clothing", "shoes"][index],
            brand: key,
            ...(!random && { ability }),
          }
        })
    )
  })
  return { version: version.replace(/(\d)(\d)$/, ".$1.$2"), brands, gear }
}

const byName = new Intl.Collator("en", { numeric: true })
const sorted = (object, nameOf) =>
  Object.fromEntries(
    Object.entries(object).sort(([, a], [, b]) =>
      byName.compare(nameOf(a), nameOf(b))
    )
  )
const save = (name, content) =>
  writeFile(new URL(`../src/data/gear/${name}.json`, import.meta.url), content)

const { version, brands, gear } = await splatoon3()
gear.sort((a, b) => byName.compare(a.name, b.name))
// One item on a line, so that a diff shows what a game update added.
const rows = gear.map((item) => `    ${JSON.stringify(item)}`).join(",\n")
const allBrands = JSON.stringify(sorted(brands, (brand) => brand.name))
await save(
  "splatoon-3",
  `{\n  "version": ${JSON.stringify(version)},\n  "brands": ${allBrands},\n  "gear": [\n${rows}\n  ]\n}\n`
)
console.log(`${gear.length} items, ${Object.keys(brands).length} brands`)
await save(
  "abilities",
  `${JSON.stringify(sorted(abilities, (name) => name), null, 2)}\n`
)
console.log(`${Object.keys(abilities).length} abilities`)
