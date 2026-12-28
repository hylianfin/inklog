"use client"

import { useRouter } from "next/navigation"

import { Form, FormFailure, TextField } from "@/components/form-fields"
import { HandleField } from "@/components/handle-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { signUp } from "@/lib/api"
import {
  check,
  email,
  handle,
  newPassword,
  required,
} from "@/lib/validation"

type Fields = "displayName" | "handle" | "email" | "password"

export function SignupForm() {
  const router = useRouter()
  const { startOver } = useRefresh()
  const { errors, failure, pending, formProps } = useForm<Fields>({
    validate: (values) =>
      check(values, {
        displayName: required("Enter the name you want to show."),
        handle,
        email,
        password: newPassword,
      }),
    submit: async ({ displayName, handle, email, password }) => {
      await signUp({
        displayName: displayName.trim(),
        handle: handle.trim(),
        email: email.trim(),
        password,
      })
      await startOver()
      router.push("/my-stats")
    },
  })

  return (
    <Form {...formProps}>
      <FieldGroup>
        <TextField
          name="displayName"
          label="Name"
          autoComplete="nickname"
          maxLength={32}
          error={errors.displayName}
        />
        <HandleField
          hint="The name in your player link. Lowercase letters, numbers, underscores and these symbols."
          error={errors.handle}
        />
        <TextField
          name="email"
          label="Email"
          type="email"
          autoComplete="username"
          error={errors.email}
        />
        <TextField
          name="password"
          label="Password"
          type="password"
          hint="At least 8 characters."
          autoComplete="new-password"
          error={errors.password}
        />
        <FormFailure>{failure}</FormFailure>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Creating your account…" : "Create account"}
        </Button>
      </FieldGroup>
    </Form>
  )
}
