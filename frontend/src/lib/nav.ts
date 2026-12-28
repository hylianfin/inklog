export const navItems = [
  { label: "Home", href: "/" },
  { label: "Battles", href: "/battles" },
  { label: "Salmon Run", href: "/salmon-run" },
  { label: "Players", href: "/players" },
  { label: "Meta", href: "/meta" },
] as const

/** Your own page, linked from the account menu. */
export const myStats = { label: "My stats", href: "/my-stats" } as const

/** What others uploaded with you in it. */
export const mentions = {
  label: "Battles with you",
  href: "/mentions",
} as const

/** Only admins get to see this one. */
export const admin = { label: "Admin", href: "/admin" } as const

/** How to let an app send battles. */
export const uploaders = {
  label: "Upload automatically",
  href: "/uploaders",
} as const

/** The app that uploads for you, on a computer. */
export const download = {
  label: "Download the app",
  href: "/download",
} as const

export const github = "https://github.com/hylianfin/inklog"

/** A page counts as current for the pages below it too, such as /battles/new. */
export function isCurrent(href: string, pathname: string) {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`))
}
