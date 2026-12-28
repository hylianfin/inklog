import type { ReportReason } from "@/lib/api"

export const reportReasons: Record<ReportReason, string> = {
  "remove-me": "I’m in it and want to be removed",
  rules: "It breaks the rules",
  copyright: "It uses my work without permission",
  illegal: "It’s illegal",
  other: "Something else",
}

export const reportHref = (page?: string) =>
  page ? `/report?page=${encodeURIComponent(page)}` : "/report"

/**
 * The page a report is about, if it's one of Inklog's. What visitors typed can
 * be anything, so nothing else is made into a link.
 */
export function pageOf(typed: string) {
  try {
    const url = new URL(typed, window.location.origin)
    if (url.origin !== window.location.origin) return null
    return {
      href: url.pathname + url.search + url.hash,
      /** Set on the page of a player who isn't on Inklog. */
      name: url.searchParams.get("name"),
      number: url.searchParams.get("number"),
      isSeenPlayer: url.pathname === "/splashtag",
    }
  } catch {
    return null
  }
}
