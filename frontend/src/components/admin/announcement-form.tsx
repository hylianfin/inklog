"use client"

import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Confirm } from "@/components/admin/confirm"
import { EmptyCard } from "@/components/empty-card"
import {
  Form,
  FormFailure,
  TextAreaField,
  TextField,
} from "@/components/form-fields"
import { FailedCard, Loading } from "@/components/page-states"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useApi, useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { useRequest } from "@/hooks/use-request"
import {
  type Announcement,
  removeAnnouncement,
  saveAnnouncement,
} from "@/lib/api"
import { check, link, required } from "@/lib/validation"

const list = "/admin/announcements"

export function NewAnnouncement() {
  return <AnnouncementForm action="Publish" done="It’s on the front page now" />
}

export function EditAnnouncement({ id }: { id: string }) {
  const { data, error, mutate } = useApi<Announcement[]>(
    "v1/admin/announcements"
  )
  const router = useRouter()
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()

  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading />
    )
  }
  const announcement = data.find((one) => one.id === id)
  if (!announcement) {
    return (
      <EmptyCard
        title="No such announcement"
        description="It may have been removed."
      />
    )
  }

  return (
    <AnnouncementForm
      announcement={announcement}
      action="Save changes"
      done="Changes saved"
    >
      <Confirm
        trigger={
          <Button type="button" variant="destructive" disabled={pending}>
            Remove
          </Button>
        }
        title={`Remove “${announcement.title}”?`}
        description="It goes from the front page and from here. You can’t get it back."
        action="Remove"
        onConfirm={() =>
          run(async () => {
            await removeAnnouncement(id)
            toast.success("Announcement removed", { id: "announcement" })
            // Not a page to come back to.
            router.replace(list)
            await refresh()
          })
        }
      />
    </AnnouncementForm>
  )
}

function AnnouncementForm({
  announcement,
  action,
  done,
  children,
}: {
  /** Without one, it's a new one. */
  announcement?: Announcement
  action: string
  /** What the message at the top says once it's saved. */
  done: string
  /** More buttons. */
  children?: React.ReactNode
}) {
  const router = useRouter()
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
      toast.success(done, { id: "announcement" })
      router.push(list)
    },
  })

  return (
    <Card>
      <CardContent>
        <Form {...formProps} className="grid max-w-190 gap-5">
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
            className="[&_textarea]:min-h-40"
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
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : action}
            </Button>
            {children}
          </div>
        </Form>
      </CardContent>
    </Card>
  )
}
