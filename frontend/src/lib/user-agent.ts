// The first that fits: Edge and Opera also call themselves Chrome, and Chrome
// calls itself Safari.
const browsers = [
  ["Edge", /Edg(e|A|iOS)?\//],
  ["Opera", /OPR\//],
  ["Firefox", /(Firefox|FxiOS)\//],
  ["Chrome", /(Chrome|CriOS)\//],
  ["Safari", /Safari\//],
] as const

const systems = [
  ["iPhone", /iPhone/],
  ["iPad", /iPad/],
  ["Android", /Android/],
  ["Windows", /Windows/],
  ["Mac", /Mac OS X|Macintosh/],
  ["Linux", /Linux/],
] as const

const nameIn = (
  names: readonly (readonly [string, RegExp])[],
  userAgent: string
) => names.find(([, pattern]) => pattern.test(userAgent))?.[0]

/** "Chrome on Mac". Apps go by the name they send, such as "InkLogApp". */
export function deviceName(userAgent: string | null) {
  if (!userAgent) return "Unknown device"
  const browser =
    nameIn(browsers, userAgent) ?? (userAgent.split(/[/\s(]/)[0] || "Unknown")
  const system = nameIn(systems, userAgent)
  return system ? `${browser} on ${system}` : browser
}
