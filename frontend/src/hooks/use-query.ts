"use client"

import { useSearchParams } from "next/navigation"

/**
 * What's in the address after the "?". Lists keep their filters there, so that
 * going back, or sharing the link, shows the same list. Use it in a Suspense.
 */
export function useQuery() {
  const query = useSearchParams()

  /** Null leaves something out of the address. */
  function setQuery(
    changes: Record<string, string | null>,
    /** Whether Back returns to how it was. */
    { step = false } = {}
  ) {
    const next = new URLSearchParams(window.location.search)
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    const url = next.size ? `?${next}` : window.location.pathname
    if (step) window.history.pushState(null, "", url)
    else window.history.replaceState(null, "", url)
  }

  return { query, setQuery }
}
