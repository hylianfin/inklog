import Link from "next/link"
import { cn } from "cn"

import { AccountMenu } from "@/components/account-menu"
import { Logo } from "@/components/logo"
import { MainNav } from "@/components/main-nav"
import { MobileNav } from "@/components/mobile-nav"
import { buttonVariants } from "@/components/ui/button"

/** Links on the left, the logo in the middle and your account on the right. */
export function SiteHeader() {
  return (
    <header className="bg-card">
      <div className="mx-auto grid max-w-307 grid-cols-[1fr_auto_1fr] items-center gap-x-4 px-4 py-2 md:px-6 md:py-3">
        <div className="flex items-center">
          <MobileNav className="-ml-2.5 lg:hidden" />
          <MainNav className="hidden lg:flex" />
        </div>
        <Link href="/">
          <Logo className="h-9 md:h-10" />
        </Link>
        <div className="flex items-center justify-end gap-3">
          <Link
            href="/battles/new"
            className={cn(buttonVariants(), "hidden md:inline-flex")}
          >
            Log a battle
          </Link>
          <AccountMenu className="hidden lg:block" />
        </div>
      </div>
    </header>
  )
}
