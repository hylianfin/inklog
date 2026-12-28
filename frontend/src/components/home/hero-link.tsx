"use client"

import Link from "next/link"
import { cn } from "cn"

import { buttonVariants } from "@/components/ui/button"
import { useMe } from "@/hooks/use-api"
import { myStats } from "@/lib/nav"

/** An invitation to sign up, or the way to your own page once you have. */
export function HeroLink() {
  const { me } = useMe()

  return (
    <Link
      href={me ? myStats.href : "/signup"}
      className={cn(buttonVariants({ variant: "win", size: "lg" }), "mt-6")}
    >
      {me ? myStats.label : "Sign up"}
    </Link>
  )
}
