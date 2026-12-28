"use client"

import Link from "next/link"
import { cn } from "cn"
import {
  ChartColumnIcon,
  DownloadIcon,
  LogOutIcon,
  SettingsIcon,
  ShieldIcon,
  UsersIcon,
} from "lucide-react"

import { PlayerAvatar } from "@/components/player-avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { buttonVariants } from "@/components/ui/button"
import { useMe } from "@/hooks/use-api"
import { useLogOut } from "@/hooks/use-log-out"
import { admin, mentions, myStats } from "@/lib/nav"

/** Your avatar with a menu, or a link to log in. */
export function AccountMenu({ className }: { className?: string }) {
  const { me, error } = useMe()
  const logOut = useLogOut()

  // Nothing yet, so that "Log in" doesn't flash by for people who are.
  if (me === undefined && !error) {
    return <div className={cn("size-11 rounded-lg bg-secondary", className)} />
  }
  if (!me) {
    return (
      <Link
        href="/login"
        className={cn(buttonVariants({ variant: "outline" }), "px-4 md:px-5")}
      >
        Log in
      </Link>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Your account"
        className={`cursor-pointer rounded-lg ${className ?? ""}`}
      >
        <PlayerAvatar name={me.displayName} src={me.avatarUrl ?? undefined} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block text-base font-bold text-foreground">
              {me.displayName}
            </span>
            @{me.handle}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href={myStats.href} />}>
          <ChartColumnIcon />
          {myStats.label}
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href={mentions.href} />}>
          <UsersIcon />
          {mentions.label}
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/settings" />}>
          <SettingsIcon />
          Settings
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/settings#import" />}>
          <DownloadIcon />
          Import battles
        </DropdownMenuItem>
        {me.role === "admin" && (
          <DropdownMenuItem render={<Link href={admin.href} />}>
            <ShieldIcon />
            {admin.label}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={logOut}>
          <LogOutIcon />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
