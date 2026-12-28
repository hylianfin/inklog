"use client"

import Link from "next/link"
import { cn } from "cn"

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import { WithPathname } from "@/components/with-pathname"
import { battleLinks, games } from "@/lib/games"
import { isCurrent, navItems } from "@/lib/nav"

const itemStyles =
  "py-2.5 font-semibold text-muted-foreground hover:text-primary data-current:text-foreground data-current:shadow-[inset_0_-3px_var(--primary)]"

export function MainNav({ className }: { className?: string }) {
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
  return (
    <NavigationMenu
      aria-label="Main"
      className={cn("max-w-none flex-none", className)}
    >
      <NavigationMenuList className="gap-x-3.5 xl:gap-x-6">
        {navItems.map((item) => {
          const current = isCurrent(item.href, pathname)

          return (
            <NavigationMenuItem key={item.href}>
              {item.href === "/battles" ? (
                <>
                  <NavigationMenuTrigger
                    data-current={current || undefined}
                    className={itemStyles}
                  >
                    {item.label}
                  </NavigationMenuTrigger>
                  <NavigationMenuContent className="p-3">
                    <BattlesMenu pathname={pathname} />
                  </NavigationMenuContent>
                </>
              ) : (
                <NavigationMenuLink
                  render={<Link href={item.href} />}
                  active={current}
                  data-current={current || undefined}
                  className={itemStyles}
                >
                  {item.label}
                </NavigationMenuLink>
              )}
            </NavigationMenuItem>
          )
        })}
      </NavigationMenuList>
    </NavigationMenu>
  )
}

/** One column per game, one link per category. */
function BattlesMenu({ pathname }: { pathname: string }) {
  return (
    <div className="grid w-126 grid-cols-3 gap-x-2">
      {games.map((game) => (
        <div key={game.slug}>
          <p id={`menu-${game.slug}`} className="px-3 pt-1.5 pb-1 font-bold">
            {game.name}
          </p>
          <ul aria-labelledby={`menu-${game.slug}`}>
            {battleLinks(game).map((link) => (
              <li key={link.href}>
                <NavigationMenuLink
                  closeOnClick
                  render={<Link href={link.href} prefetch />}
                  active={pathname === link.href}
                  className="font-semibold text-muted-foreground"
                >
                  {link.label}
                </NavigationMenuLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
