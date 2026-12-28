// Copies the icons that the pages use to public/icons, named by the keys that
// battles use, and lists them in src/data/icons.json. After a game update:
//
//   npm pack @hacceuee/s3-pixel-icons && tar -xzf hacceuee-s3-pixel-icons-*.tgz
//   node scripts/copy-icons.mjs package
//
// The icons are by hacceuee, under CC BY-NC 4.0: free to use with credit (it's
// in the footer) and only without making money, so no ads or paid features.
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { setTimeout as wait } from "node:timers/promises"

const source = process.argv[2]
if (!source) throw new Error("Usage: node scripts/copy-icons.mjs <package>")
const target = new URL("../public/icons/", import.meta.url)

const plain = (name) =>
  name
    .toLowerCase()
    .replace(/^(chunk|sub|special) - /, "")
    .replace(/[^a-z0-9+]/g, "")

/** Where the artist's names differ from the game's, after plain(). */
const otherNames = {
  abilitydoubler: "2xability",
  subresistanceup: "bombresist",
  inkrecoveryup: "inkrecovery",
  inkresistanceup: "inkresist",
  inksavermain: "mainsaver",
  inksaversub: "subsaver",
  tentamissiles: "tentamissles",
  krakenroyale: "kraken",
  bamboozler14mki: "bamboozler",
  killerwail51: "killerway50",
  ordershotreplica: "ordershooterreplica",
  dualiesquelchers: "squelcherdualies",
  customdualiesquelchers: "customsquelcherdualies",
}

const load = async (list) => {
  const response = await fetch(`https://stat.ink/api/v3/${list}`)
  if (!response.ok) throw new Error(`${response.status} for ${list}`)
  await wait(1000) // stat.ink asks scripts to go slowly
  return response.json()
}
const named = (item) => ({ key: item.key, name: item.name.en_US })
const weapons = await load("weapon")
const wanted = {
  abilities: {
    folder: "Chunks Icons/No Frames",
    items: [
      ...(await load("ability")).map(named),
      { key: "unknown", name: "Unassigned" },
    ],
  },
  modes: {
    folder: "Game Modes & Lobby Icons",
    items: (await load("rule")).map(named),
  },
  specials: {
    folder: "Subs & Specials",
    // Battles only have the names of specials, so those name the files too.
    items: [...new Set(weapons.map(({ special }) => special.name.en_US))].map(
      (name) => ({ key: plain(name), name })
    ),
  },
  weapons: { folder: "Weapons", items: weapons.map(named) },
}

const copied = {}
for (const [kind, { folder, items }] of Object.entries(wanted)) {
  const files = await readdir(path.join(source, folder), { recursive: true })
  const byName = new Map(
    files
      .filter((file) => file.endsWith(".png"))
      .map((file) => [plain(path.basename(file, ".png")), file])
  )
  await mkdir(new URL(`${kind}/`, target), { recursive: true })
  copied[kind] = []
  for (const { key, name } of items) {
    const file = byName.get(plain(name)) ?? byName.get(otherNames[plain(name)])
    if (!file) {
      console.warn(`No icon in ${kind} for ${name}`)
      continue
    }
    await copyFile(
      path.join(source, folder, file),
      new URL(`${kind}/${key}.png`, target)
    )
    copied[kind].push(key)
  }
  copied[kind].sort()
}
await copyFile(path.join(source, "LICENSE"), new URL("LICENSE", target))
await writeFile(
  new URL("../src/data/icons.json", import.meta.url),
  `${JSON.stringify(copied, null, 2)}\n`
)
console.log(
  Object.entries(copied)
    .map(([kind, keys]) => `${keys.length} ${kind}`)
    .join(", ")
)
