"use client"

import * as React from "react"

/** What was typed, once someone has stopped typing for a moment. */
export function useSettled(value: string) {
  const [settled, setSettled] = React.useState(value)

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), 250)
    return () => window.clearTimeout(timer)
  }, [value])

  return settled
}
