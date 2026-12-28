"use client"

import * as React from "react"
import { MailIcon } from "lucide-react"

import { Form, FormFailure, TextField } from "@/components/form-fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useForm } from "@/hooks/use-form"
import { requestPasswordReset } from "@/lib/api"
import { check, email } from "@/lib/validation"

export function ForgotPasswordForm() {
  const [sent, setSent] = React.useState(false)
  const { errors, failure, pending, formProps } = useForm<"email">({
    validate: (values) => check(values, { email }),
    submit: async ({ email }) => {
      await requestPasswordReset({ email: email.trim() })
      setSent(true)
    },
  })

  if (sent) {
    return (
      <Alert variant="notice">
        <MailIcon />
        <AlertTitle>Check your email</AlertTitle>
        <AlertDescription>
          If that address has an account, a reset link is on its way.
        </AlertDescription>
      </Alert>
    )
  }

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
        <FormFailure>{failure}</FormFailure>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Sending…" : "Send reset link"}
        </Button>
      </FieldGroup>
    </Form>
  )
}
