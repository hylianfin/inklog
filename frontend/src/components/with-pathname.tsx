"use client"

import * as React from "react"
import { usePathname } from "next/navigation"

type Props = { children: (pathname: string) => React.ReactNode }

/**
 * Gives its children the path of the current page. The pages of players are
 * built before their address is known, so there it's empty for a moment.
 */
export function WithPathname({ children }: Props) {
  return (
    <React.Suspense fallback={children("")}>
      <Known>{children}</Known>
    </React.Suspense>
  )
}

function Known({ children }: Props) {
  return children(usePathname())
}
