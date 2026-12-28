import Link from "next/link"
import { cn } from "cn"

import { reportHref } from "@/lib/reports"

export function ReportLink({
  page,
  className,
}: {
  page: string
  className?: string
}) {
  return (
    <Link
      href={reportHref(page)}
      rel="nofollow"
      className={cn(
        "w-fit py-1 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground",
        className
      )}
    >
      Report this page
    </Link>
  )
}
