import { cacheLife } from "next/cache"

import { github } from "@/lib/nav"

/** The newest version, and where its files are. */
export type DesktopApp = { version: string; mac: string; windows: string }

type Release = {
  tag_name: string
  assets: { name: string; browser_download_url: string }[]
}

const files = `${github}/releases/download/`

/** What to offer while GitHub doesn't answer. */
const known: DesktopApp = {
  version: "0.2.0",
  mac: `${files}desktop-v0.2.0/Inklog_0.2.0_universal.dmg`,
  windows: `${files}desktop-v0.2.0/Inklog_0.2.0_x64-setup.exe`,
}

/** The newest release of the desktop app, looked up about once an hour. */
export async function latestDesktopApp(): Promise<DesktopApp> {
  "use cache"
  cacheLife("hours")

  try {
    const response = await fetch(
      "https://api.github.com/repos/hylianfin/inklog/releases/latest",
      { signal: AbortSignal.timeout(5000) }
    )
    if (!response.ok) return known
    return read((await response.json()) as Release) ?? known
  } catch {
    return known
  }
}

/** Null if it isn't a release of the app, or one of its files is missing. */
function read({ tag_name, assets }: Release): DesktopApp | null {
  const version = /^desktop-v([\w.-]+)$/.exec(tag_name)?.[1]
  const find = (ending: string) =>
    assets
      .filter(({ name }) => name.endsWith(ending))
      .map((file) => file.browser_download_url)
      .find((url) => url.startsWith(files))
  const mac = find(".dmg")
  const windows = find("-setup.exe")
  return version && mac && windows ? { version, mac, windows } : null
}
