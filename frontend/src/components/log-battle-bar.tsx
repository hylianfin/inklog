"use client"

import Link from "next/link"
import { cn } from "cn"

import { buttonVariants } from "@/components/ui/button"
import { WithPathname } from "@/components/with-pathname"

/** On phones the main action sits at the bottom of the screen. */
export function LogBattleBar() {
  return (
    <WithPathname>{(pathname) => <Bar pathname={pathname} />}</WithPathname>
  )
}

function Bar({ pathname }: { pathname: string }) {
  // These pages have buttons of their own, which the bar would cover.
  if (["/battles/new", "/settings", "/admin"].includes(pathname)) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:hidden">
      <Link
        href="/battles/new"
        className={cn(buttonVariants({ size: "lg" }), "w-full")}
      >
        Log a battle
      </Link>
    </div>
  )
}
