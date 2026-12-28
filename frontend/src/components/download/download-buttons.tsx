"use client"

import * as React from "react"
import { cn } from "cn"
import { DownloadIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import type { DesktopApp } from "@/lib/desktop-app"

type Computer = "mac" | "windows" | "phone"

function thisComputer(): Computer | null {
  const { userAgent, maxTouchPoints } = navigator
  if (/Android|iPhone|iPad|Mobile/.test(userAgent)) return "phone"
  if (userAgent.includes("Windows")) return "windows"
  // An iPad says that it's a Mac, but no Mac has a touchscreen.
  if (userAgent.includes("Macintosh"))
    return maxTouchPoints > 1 ? "phone" : "mac"
  return null
}

const never = () => () => {}

/** Both files, with the one for this computer first. */
export function DownloadButtons({ app }: { app: DesktopApp }) {
  // The server doesn't know, so the page starts with the Mac first.
  const computer = React.useSyncExternalStore(never, thisComputer, () => null)
  const files = [
    { system: "Mac", url: app.mac },
    { system: "Windows", url: app.windows },
  ]
  if (computer === "windows") files.reverse()
  const [first, second] = files

  return (
    <>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <a
          href={first.url}
          className={cn(buttonVariants({ size: "lg" }), "h-14.5 text-lg")}
        >
          <DownloadIcon className="size-5" />
          Download for {first.system}
        </a>
        <a
          href={second.url}
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "h-14.5 border-transparent text-lg"
          )}
        >
          <DownloadIcon className="size-5" />
          <span className="sr-only">Download for </span>
          {second.system}
        </a>
      </div>
      <p className="mt-4 text-sm text-balance text-muted-foreground">
        {computer === "phone"
          ? "It runs on a computer, so open this page on your Mac or PC."
          : `Free. Version ${app.version} for any Mac, and for Windows 10 and 11.`}
      </p>
    </>
  )
}
