"use client"

import * as React from "react"
import { MenuIcon } from "lucide-react"

import { AdminLogo, AdminMenu } from "@/components/admin/admin-menu"
import { FailedCard, Loading } from "@/components/page-states"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useMe } from "@/hooks/use-api"
import type { Me } from "@/lib/api"

/**
 * To anyone who isn't an admin, these pages don't exist. That's only what they
 * see: the server decides who gets the data and who may change it.
 */
export function AdminShell({
  notFound,
  children,
}: {
  notFound: React.ReactNode
  children: React.ReactNode
}) {
  const { me, error, retry } = useMe()

  if (me === null || (me && me.role !== "admin")) return notFound
  if (!me) {
    return (
      <main className="mx-auto w-full max-w-307 px-4 pt-6 md:px-6 md:pt-8">
        {error ? <FailedCard error={error} onRetry={retry} /> : <Loading />}
      </main>
    )
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto bg-foreground lg:block">
        <AdminMenu me={me} />
      </aside>
      <PhoneBar me={me} />
      <main className="mx-auto grid w-full max-w-300 min-w-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 pt-5 pb-12 md:px-8 md:pt-8">
        {children}
      </main>
    </div>
  )
}

/** On smaller screens the menu is behind a button. */
function PhoneBar({ me }: { me: Me }) {
  const [open, setOpen] = React.useState(false)

  return (
    <header className="sticky top-0 z-40 flex items-center gap-1 bg-foreground px-2 py-1.5 text-white lg:hidden [&_a:focus-visible]:outline-win">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label="Admin menu"
              className="hover:bg-white/10 hover:text-white focus-visible:outline-win aria-expanded:bg-white/10 aria-expanded:text-white"
            />
          }
        >
          <MenuIcon className="size-6" />
        </SheetTrigger>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="gap-0 bg-foreground text-base data-[side=left]:w-72 data-[side=left]:border-0"
        >
          <SheetTitle className="sr-only">Admin menu</SheetTitle>
          <AdminMenu me={me} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <AdminLogo className="py-0.5" />
    </header>
  )
}
