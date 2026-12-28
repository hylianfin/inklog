"use client"

import * as React from "react"
import { toast } from "sonner"

import { Confirm } from "@/components/admin/confirm"
import {
  Form,
  FormFailure,
  TextAreaField,
  TextField,
} from "@/components/form-fields"
import { FailedCard, Loading } from "@/components/page-states"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { useApi, useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { useRequest } from "@/hooks/use-request"
import {
  type Announcement,
  removeAnnouncement,
  saveAnnouncement,
} from "@/lib/api"
import { dateAndTime } from "@/lib/dates"
import { check, link, required } from "@/lib/validation"

/** News for the front page: write it, change it, take it away. */
export function Announcements() {
  const { data, error, mutate } = useApi<Announcement[]>(
    "v1/admin/announcements"
  )
  // Starts over with empty fields after each new one.
  const [written, setWritten] = React.useState(0)

  return (
    <>
      <Card>
        <CardContent>
          <CardTitle>New announcement</CardTitle>
          <p className="mt-1 mb-5 max-w-190 text-muted-foreground">
            The front page shows the newest one in full, and the two before it
            folded. Everyone sees them, also without an account.
          </p>
          <AnnouncementForm
            key={written}
            action="Announce"
            onSaved={() => {
              setWritten(written + 1)
              toast.success("It’s on the front page now", {
                id: "announcement",
              })
            }}
          />
        </CardContent>
      </Card>
      {!data ? (
        error ? (
          <FailedCard error={error} onRetry={() => mutate()} />
        ) : (
          <Loading className="h-32" />
        )
      ) : (
        data.length > 0 && (
          <ul className="grid gap-3 md:gap-4">
            {data.map((announcement) => (
              <li key={announcement.id}>
                <AnnouncementCard announcement={announcement} />
              </li>
            ))}
          </ul>
        )
      )}
    </>
  )
}

function AnnouncementCard({ announcement }: { announcement: Announcement }) {
  const { id, title, message, linkUrl, createdAt } = announcement
  const [editing, setEditing] = React.useState(false)
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()

  return (
    <Card>
      <CardContent>
        {editing ? (
          <AnnouncementForm
            announcement={announcement}
            action="Save"
            onSaved={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <>
            <time
              dateTime={createdAt}
              className="text-sm text-muted-foreground"
            >
              {dateAndTime(createdAt)}
            </time>
            <CardTitle className="mt-1 wrap-anywhere">{title}</CardTitle>
            <p className="mt-1 text-pretty wrap-anywhere whitespace-pre-line">
              {message}
            </p>
            {linkUrl && (
              <a
                href={linkUrl}
                className="mt-2 block font-semibold wrap-anywhere text-primary underline-offset-4 hover:underline"
              >
                {linkUrl}
              </a>
            )}
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Button
                variant="outline"
                aria-label={`Edit “${title}”`}
                onClick={() => setEditing(true)}
              >
                Edit
              </Button>
              <Confirm
                trigger={
                  <Button
                    variant="outline"
                    disabled={pending}
                    aria-label={`Remove “${title}”`}
                  >
                    Remove
                  </Button>
                }
                title={`Remove “${title}”?`}
                description="It goes from the front page and from here. You can’t get it back."
                action="Remove"
                onConfirm={() =>
                  run(async () => {
                    await removeAnnouncement(id)
                    await refresh()
                  })
                }
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function AnnouncementForm({
  announcement,
  action,
  onSaved,
  onCancel,
}: {
  /** Without one, it's a new one. */
  announcement?: Announcement
  action: string
  onSaved: () => void
  onCancel?: () => void
}) {
  const { refresh } = useRefresh()
  const { errors, failure, pending, formProps } = useForm<
    "title" | "message" | "linkUrl"
  >({
    validate: (values) =>
      check(values, {
        title: required("Give it a title."),
        message: required("Write what’s new."),
        linkUrl: link,
      }),
    submit: async ({ title, message, linkUrl }) => {
      await saveAnnouncement({
        id: announcement?.id,
        title: title.trim(),
        message: message.trim(),
        linkUrl: linkUrl.trim() || null,
      })
      await refresh()
      onSaved()
    },
  })

  return (
    <Form {...formProps} className="grid max-w-190 gap-4">
      <TextField
        name="title"
        label="Title"
        defaultValue={announcement?.title}
        placeholder="Salmon Run is here"
        maxLength={100}
        autoComplete="off"
        error={errors.title}
      />
      <TextAreaField
        name="message"
        label="Message"
        defaultValue={announcement?.message}
        maxLength={2000}
        rows={4}
        error={errors.message}
      />
      <TextField
        name="linkUrl"
        label="Link (optional)"
        hint="Shown as “Read more” below the message."
        type="url"
        defaultValue={announcement?.linkUrl ?? ""}
        placeholder="https://"
        maxLength={2000}
        autoComplete="off"
        error={errors.linkUrl}
      />
      <FormFailure>{failure}</FormFailure>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : action}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </Form>
  )
}
