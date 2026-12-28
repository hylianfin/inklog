"use client"

import { useApi } from "@/hooks/use-api"
import type { SiteSettings } from "@/lib/api"

/** What admins want everyone to know, on top of every page. */
export function SiteNotice() {
  const { data } = useApi<SiteSettings>("v1/site")
  if (!data?.notice) return null
  return (
    <p
      role="status"
      className="bg-win px-4 py-2 text-center font-semibold wrap-anywhere text-win-foreground"
    >
      {data.notice}
    </p>
  )
}
