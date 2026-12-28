"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"

const never = () => () => {}

/** Inklog's own address, which the server doesn't know when it builds pages. */
const useOrigin = () =>
  React.useSyncExternalStore(
    never,
    () => window.location.origin,
    () => "https://…"
  )

/** Something to copy. `{origin}` in it becomes the address of this site. */
export function Code({ children }: { children: string }) {
  const text = children.replaceAll("{origin}", useOrigin())
  const [copied, setCopied] = React.useState(false)

  return (
    <div className="mt-3 flex items-start gap-3 rounded-lg bg-secondary p-3">
      <pre className="min-w-0 flex-1 self-center overflow-x-auto text-sm leading-[1.6]">
        <code>{text}</code>
      </pre>
      <Button
        variant="outline"
        onClick={async () => {
          await navigator.clipboard.writeText(text)
          setCopied(true)
        }}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  )
}
