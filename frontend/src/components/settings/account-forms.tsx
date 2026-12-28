"use client"

import * as React from "react"
import { toast } from "sonner"

import { Form, FormFailure, TextField } from "@/components/form-fields"
import { DiscordIcon } from "@/components/auth/discord-button"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { useRequest } from "@/hooks/use-request"
import {
  continueWithDiscord,
  type Me,
  updateEmail,
  updatePassword,
} from "@/lib/api"
import { check, email, newPassword, required } from "@/lib/validation"

export function AccountForms({ me }: { me: Me }) {
  // Counts the saves, so that a saved form starts over with empty passwords.
  const [saves, setSaves] = React.useState(0)
  const { refresh } = useRefresh()

  async function onSave(message: string) {
    await refresh()
    setSaves((count) => count + 1)
    toast.success(message, { id: "account" })
  }

  return (
    <div className="divide-y *:py-6 *:first:pt-0 *:last:pb-0">
      <EmailForm key={`email-${saves}`} me={me} onSave={onSave} />
      <PasswordForm key={`password-${saves}`} me={me} onSave={onSave} />
      <Discord me={me} />
    </div>
  )
}

type FormProps = { me: Me; onSave: (message: string) => Promise<void> }

function EmailForm({ me, onSave }: FormProps) {
  const { errors, failure, pending, formProps } = useForm<"email" | "password">(
    {
      validate: (values) =>
        check(values, {
          email,
          password: me.hasPassword
            ? required("Enter your password to change your email.")
            : undefined,
        }),
      submit: async ({ email, password }) => {
        await updateEmail({ email: email.trim(), password })
        await onSave("Email changed")
      },
    }
  )

  return (
    <Form {...formProps}>
      <FieldGroup>
        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            defaultValue={me.email}
            error={errors.email}
          />
          {me.hasPassword && (
            <TextField
              name="password"
              label="Current password"
              type="password"
              autoComplete="current-password"
              error={errors.password}
            />
          )}
        </div>
        <FormFailure>{failure}</FormFailure>
        <Button type="submit" variant="outline" disabled={pending} className="w-fit">
          {pending ? "Saving…" : "Change email"}
        </Button>
      </FieldGroup>
    </Form>
  )
}

function PasswordForm({ me, onSave }: FormProps) {
  const { errors, failure, pending, formProps } = useForm<"current" | "next">({
    validate: (values) =>
      check(values, {
        current: me.hasPassword
          ? required("Enter your current password.")
          : undefined,
        next: newPassword,
      }),
    submit: async ({ current, next }) => {
      await updatePassword({ current, next })
      await onSave(me.hasPassword ? "Password changed" : "Password set")
    },
  })

  return (
    <Form {...formProps}>
      <FieldGroup>
        {/* Lets password managers match the new password to this account. */}
        <input
          type="text"
          name="username"
          autoComplete="username"
          value={me.email}
          readOnly
          hidden
        />
        <div className="grid gap-5 md:grid-cols-2">
          {me.hasPassword && (
            <TextField
              name="current"
              label="Current password"
              type="password"
              autoComplete="current-password"
              error={errors.current}
            />
          )}
          <TextField
            name="next"
            label="New password"
            type="password"
            hint="At least 8 characters."
            autoComplete="new-password"
            error={errors.next}
          />
        </div>
        <FormFailure>{failure}</FormFailure>
        <Button type="submit" variant="outline" disabled={pending} className="w-fit">
          {pending
            ? "Saving…"
            : me.hasPassword
              ? "Change password"
              : "Set password"}
        </Button>
      </FieldGroup>
    </Form>
  )
}

function Discord({ me }: { me: Me }) {
  const { pending, run } = useRequest()

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <DiscordIcon className="size-7 text-[#5865f2]" />
      <div className="min-w-0 flex-[1_1_200px]">
        <p className="font-semibold">Discord</p>
        <p className="text-[0.9375rem] text-muted-foreground">
          {me.hasDiscord
            ? "Connected. You can log in with it."
            : "Not connected. Connect it to log in without a password."}
        </p>
      </div>
      {!me.hasDiscord && (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => run(() => continueWithDiscord({ link: true }))}
        >
          Connect
        </Button>
      )}
    </div>
  )
}
