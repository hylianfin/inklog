"use client"

import Link from "next/link"

import { mainCell, TableCard } from "@/components/admin/list-parts"
import { EmptyCard } from "@/components/empty-card"
import { FailedCard, Loading } from "@/components/page-states"
import { Badge } from "@/components/ui/badge"
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useApi } from "@/hooks/use-api"
import type { Announcement } from "@/lib/api"
import { dayName } from "@/lib/dates"

/** All news, and which of it the front page shows. */
export function Announcements() {
  const { data, error, mutate } = useApi<Announcement[]>(
    "v1/admin/announcements"
  )

  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading />
    )
  }
  if (data.length === 0) {
    return (
      <EmptyCard
        title="No announcements yet"
        description="The front page shows the newest one in full, and the two before it folded."
      />
    )
  }

  return (
    <TableCard label="Announcements">
      <TableHeader>
        <TableRow>
          <TableHead>Announcement</TableHead>
          <TableHead>Front page</TableHead>
          <TableHead className="hidden sm:table-cell">Published</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map(({ id, title, message, createdAt }, index) => (
          <TableRow key={id} className="hover:bg-muted/60">
            <TableCell className={`${mainCell} py-0`}>
              <Link
                href={`/admin/announcements/${id}`}
                className="group block py-3"
              >
                <span className="block truncate font-bold underline-offset-4 group-hover:underline">
                  {title}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {message}
                </span>
              </Link>
            </TableCell>
            <TableCell>
              <Place index={index} />
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              {dayName(createdAt)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </TableCard>
  )
}

/** The front page shows the newest three. */
function Place({ index }: { index: number }) {
  if (index === 0) return <Badge variant="win">In full</Badge>
  if (index < 3) return <Badge variant="secondary">Folded</Badge>
  return <span className="text-sm text-muted-foreground">Not shown</span>
}
