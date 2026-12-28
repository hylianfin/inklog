"use client"

import Link from "next/link"
import { toast } from "sonner"

import { Form, FormFailure, TextField } from "@/components/form-fields"
import { FailedCard, Loading } from "@/components/page-states"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { useApi } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { useRequest } from "@/hooks/use-request"
import { changeSite, type SiteSettings } from "@/lib/api"
import { check, required } from "@/lib/validation"

const switches = [
  {
    key: "signUpsPaused",
    label: "Pause sign-ups",
    hint: "Nobody can make a new account. Everyone who has one can still log in.",
  },
  {
    key: "uploadsPaused",
    label: "Pause new battles",
    hint: "Nobody can upload, import or log battles. Uploader apps get an error, and can send the battles later.",
  },
] as const

/** What an admin can change for the whole site at once. */
export function SiteControls() {
  const { data, error, mutate } = useApi<SiteSettings>("v1/site")
  const { pending, run } = useRequest()

  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading />
    )
  }

  const save = (changes: Partial<SiteSettings>) =>
    run(async () => {
      await mutate(changeSite(changes), { revalidate: false })
    })

  return (
    <>
      <Card>
        <CardContent>
          <CardTitle>Message for everyone</CardTitle>
          <p className="mt-1 mb-5 text-muted-foreground">
            For something urgent, in one line. It’s on top of every page of the
            site until you remove it. News goes in{" "}
            <Link
              href="/admin/announcements"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Announcements
            </Link>
            .
          </p>
          <NoticeForm
            // Starts over with what was saved.
            key={data.notice}
            notice={data.notice}
            onSaved={(settings) => mutate(settings, { revalidate: false })}
          />
          {data.notice && (
            <Button
              variant="outline"
              disabled={pending}
              className="mt-3"
              onClick={() => save({ notice: null })}
            >
              Remove message
            </Button>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-6">
          <CardTitle>In an emergency</CardTitle>
          {switches.map(({ key, label, hint }) => (
            <Field key={key} orientation="horizontal" className="gap-4">
              <FieldContent>
                <FieldLabel htmlFor={key} className="text-base">
                  {label}
                </FieldLabel>
                <FieldDescription
                  id={`${key}-hint`}
                  className="text-[0.9375rem]"
                >
                  {hint}
                </FieldDescription>
              </FieldContent>
              <Switch
                id={key}
                aria-describedby={`${key}-hint`}
                checked={data[key]}
                disabled={pending}
                // It only moves once the server has saved the change.
                onCheckedChange={(next) => save({ [key]: next })}
              />
            </Field>
          ))}
        </CardContent>
      </Card>
    </>
  )
}

function NoticeForm({
  notice,
  onSaved,
}: {
  notice: string | null
  onSaved: (settings: SiteSettings) => void
}) {
  const { errors, failure, pending, formProps } = useForm<"notice">({
    validate: (values) =>
      check(values, { notice: required("Write a message first.") }),
    submit: async (values) => {
      onSaved(await changeSite({ notice: values.notice.trim() }))
      toast.success("Everyone sees your message now", { id: "site" })
    },
  })

  return (
    <Form {...formProps} className="grid gap-3">
      <TextField
        name="notice"
        label="Message"
        placeholder="Inklog is down for repairs tonight from 20:00 to 21:00."
        defaultValue={notice ?? ""}
        maxLength={300}
        autoComplete="off"
        error={errors.notice}
      />
      <FormFailure>{failure}</FormFailure>
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Saving…" : "Show message"}
      </Button>
    </Form>
  )
}
