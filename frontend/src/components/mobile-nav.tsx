"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { WithPathname } from "@/components/with-pathname"
import { useMe } from "@/hooks/use-api"
import { useLogOut } from "@/hooks/use-log-out"
import { battleLinks, games } from "@/lib/games"
import { admin, isCurrent, mentions, myStats, navItems } from "@/lib/nav"

const linkStyles =
  "rounded-lg px-3 py-3 text-lg font-semibold text-muted-foreground aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"

const accountItems = {
  loggedIn: [myStats, mentions, { label: "Settings", href: "/settings" }],
  loggedOut: [
    { label: "Log in", href: "/login" },
    { label: "Sign up", href: "/signup" },
  ],
}

export function MobileNav({ className }: { className?: string }) {
  return (
    <WithPathname>
      {(pathname) => <Menu pathname={pathname} className={className} />}
    </WithPathname>
  )
}

function Menu({
  pathname,
  className,
}: {
  pathname: string
  className?: string
}) {
  const [open, setOpen] = React.useState(false)
  const { me } = useMe()
  const logOut = useLogOut()

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Menu"
            className={className}
          />
        }
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
          className="size-6"
        >
          <path d="M4 8h16M4 16h16" />
        </svg>
      </SheetTrigger>
      <SheetContent side="left">
        <SheetHeader>
          <SheetTitle className="text-xl font-bold">Menu</SheetTitle>
        </SheetHeader>
        <nav aria-label="Main" className="flex flex-col px-2">
          {navItems.map((item) =>
            item.href === "/battles" ? (
              <BattlesGroup
                key={item.href}
                pathname={pathname}
                onNavigate={() => setOpen(false)}
              />
            ) : (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={
                  isCurrent(item.href, pathname) ? "page" : undefined
                }
                className={linkStyles}
              >
                {item.label}
              </Link>
            )
          )}
        </nav>
        <nav
          aria-label="Your account"
          className="mx-5 flex flex-col border-t pt-3 *:-mx-3"
        >
          {[
            ...accountItems[me ? "loggedIn" : "loggedOut"],
            ...(me?.role === "admin" ? [admin] : []),
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={item.href === pathname ? "page" : undefined}
              className={linkStyles}
            >
              {item.label}
            </Link>
          ))}
          {me && (
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                logOut()
              }}
              className={cn(linkStyles, "cursor-pointer text-left")}
            >
              Log out
            </button>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  )
}

/** Battles opens in place, and starts open on any battles page. */
function BattlesGroup({
  pathname,
  onNavigate,
}: {
  pathname: string
  onNavigate: () => void
}) {
  return (
    <Collapsible defaultOpen={isCurrent("/battles", pathname)}>
      <CollapsibleTrigger
        className={cn(
          linkStyles,
          "group flex w-full cursor-pointer items-center justify-between text-left"
        )}
      >
        Battles
        <ChevronDownIcon
          aria-hidden="true"
          className="size-5 transition-transform group-data-panel-open:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-2 pl-3">
        {games.map((game) => (
          <div key={game.slug} className="pt-1">
            <p
              id={`phone-menu-${game.slug}`}
              className="px-3 py-1 font-bold"
            >
              {game.name}
            </p>
            <ul aria-labelledby={`phone-menu-${game.slug}`}>
              {battleLinks(game).map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    prefetch
                    onClick={onNavigate}
                    aria-current={pathname === link.href ? "page" : undefined}
                    className={cn(linkStyles, "block py-2.5 text-base")}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}
