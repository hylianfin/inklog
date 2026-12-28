"use client"

import { ChevronDownIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { useApi } from "@/hooks/use-api"
import type { Announcement } from "@/lib/api"
import { dayName } from "@/lib/dates"

/**
 * News from the admins: the newest in full, and the ones before it folded.
 * Without any, or if they don't load, the front page goes without.
 */
export function Announcements() {
  const { data } = useApi<Announcement[]>("v1/announcements")
  if (!data?.length) return null
  const [newest, ...earlier] = data

  return (
    <section aria-label="Announcements" className="mt-4 md:mt-6">
      <Card>
        <CardContent>
          <p className="flex items-center gap-3">
            <Badge variant="win" className="h-6 px-2.5 text-sm font-bold">
              News
            </Badge>
            <Day of={newest} />
          </p>
          <CardTitle className="mt-2.5 text-2xl wrap-anywhere">
            {newest.title}
          </CardTitle>
          <Message of={newest} />
          {earlier.length > 0 && (
            <ul className="mt-5 -mb-2">
              {earlier.map((announcement) => (
                <li key={announcement.id} className="border-t">
                  <Collapsible>
                    <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 py-3 text-left">
                      <span className="min-w-0 flex-1 font-semibold wrap-anywhere">
                        {announcement.title}
                      </span>
                      <Day of={announcement} />
                      <ChevronDownIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-primary transition-transform group-data-panel-open:rotate-180"
                      />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="pb-4">
                      <Message of={announcement} />
                    </CollapsibleContent>
                  </Collapsible>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

function Day({ of: { createdAt } }: { of: Announcement }) {
  return (
    <time
      dateTime={createdAt}
      className="shrink-0 text-sm text-muted-foreground"
    >
      {dayName(createdAt)}
    </time>
  )
}

function Message({ of: { message, linkUrl, title } }: { of: Announcement }) {
  return (
    <div className="mt-1 leading-[1.6]">
      <p className="text-pretty wrap-anywhere whitespace-pre-line">{message}</p>
      {linkUrl && (
        <a
          href={linkUrl}
          aria-label={`Read more: ${title}`}
          className="mt-2 inline-block font-bold text-primary underline-offset-4 hover:underline"
        >
          Read more
        </a>
      )}
    </div>
  )
}
