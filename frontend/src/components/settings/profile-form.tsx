"use client"

import * as React from "react"
import { toast } from "sonner"

import { Form, FormFailure, TextField } from "@/components/form-fields"
import { HandleField } from "@/components/handle-field"
import { PlayerAvatar } from "@/components/player-avatar"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { type Me, updateProfile } from "@/lib/api"
import { check, handle, required } from "@/lib/validation"

const BIO_LENGTH = 160

export function ProfileForm({ me }: { me: Me }) {
  const [bio, setBio] = React.useState(me.bio ?? "")
  const { refresh } = useRefresh()
  const { errors, failure, pending, formProps } = useForm<
    "displayName" | "handle" | "bio"
  >({
    validate: (values) =>
      check(values, {
        displayName: required("Enter the name you want to show."),
        handle,
      }),
    submit: async ({ displayName, handle, bio }) => {
      await updateProfile({
        displayName: displayName.trim(),
        handle: handle.trim(),
        bio: bio.trim() || null,
      })
      await refresh()
      toast.success("Profile saved", { id: "profile" })
    },
  })

  return (
    <Form {...formProps}>
      <FieldGroup>
        <div className="flex items-center gap-4">
          <PlayerAvatar
            name={me.displayName}
            src={me.avatarUrl ?? undefined}
            className="size-18 rounded-2xl"
          />
          <div>
            <p className="font-bold">{me.displayName}</p>
            <p className="text-muted-foreground">@{me.handle}</p>
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            name="displayName"
            label="Name"
            defaultValue={me.displayName}
            autoComplete="nickname"
            maxLength={32}
            error={errors.displayName}
          />
          <HandleField
            hint="Changing it changes your player link."
            defaultValue={me.handle}
            error={errors.handle}
          />
        </div>
        <Field>
          <FieldLabel htmlFor="bio">Bio</FieldLabel>
          <Textarea
            id="bio"
            name="bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={BIO_LENGTH}
            aria-describedby="bio-count"
          />
          <FieldDescription id="bio-count">
            {bio.length} of {BIO_LENGTH} characters
          </FieldDescription>
        </Field>
        <FormFailure>{failure}</FormFailure>
        <Button type="submit" disabled={pending} className="w-fit">
          {pending ? "Saving…" : "Save profile"}
        </Button>
      </FieldGroup>
    </Form>
  )
}
