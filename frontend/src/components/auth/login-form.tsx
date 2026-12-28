"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"

import { Form, FormFailure, TextField } from "@/components/form-fields"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { logIn } from "@/lib/api"
import { check, email, required } from "@/lib/validation"

export function LoginForm() {
  const router = useRouter()
  const { startOver } = useRefresh()
  const { errors, failure, pending, formProps } = useForm<"email" | "password">({
    validate: (values) =>
      check(values, { email, password: required("Enter your password.") }),
    submit: async ({ email, password }) => {
      await logIn({ email: email.trim(), password })
      await startOver()
      router.push("/my-stats")
    },
  })

  return (
    <Form {...formProps}>
      <FieldGroup>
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
          autoComplete="current-password"
          error={errors.password}
        />
        <FormFailure>{failure}</FormFailure>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Logging in…" : "Log in"}
        </Button>
        <Link
          href="/forgot-password"
          className="mx-auto font-semibold text-primary underline-offset-4 hover:underline"
        >
          Forgot your password?
        </Link>
      </FieldGroup>
    </Form>
  )
}
