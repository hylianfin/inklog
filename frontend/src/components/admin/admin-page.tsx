import * as React from "react"
import Link from "next/link"
import { ChevronLeftIcon } from "lucide-react"

import { Loading } from "@/components/page-states"

type Target = { label: string; href: string }

/** A page of the admin area: its title, one main action, and the content. */
export function AdminPage({
  title,
  description,
  back,
  action,
  children,
}: {
  title: string
  description?: string
  /** The list this page belongs to. */
  back?: Target
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <>
      {back && <BackLink {...back} />}
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.025em]">
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-balance text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      <React.Suspense fallback={<Loading />}>{children}</React.Suspense>
    </>
  )
}

export function BackLink({ label, href }: Target) {
  return (
    <Link
      href={href}
      className="-mb-2 -ml-1 flex w-fit items-center gap-1 py-1 pr-2 font-semibold text-muted-foreground transition-colors hover:text-primary"
    >
      <ChevronLeftIcon aria-hidden="true" className="size-4.5" />
      {label}
    </Link>
  )
}
