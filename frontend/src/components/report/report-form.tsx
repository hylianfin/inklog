"use client"

import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

import {
  Form,
  FormFailure,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/form-fields"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { useForm } from "@/hooks/use-form"
import { type ReportReason, sendReport } from "@/lib/api"
import { reportReasons } from "@/lib/reports"
import { check, email, required } from "@/lib/validation"

type Fields = "page" | "reason" | "message" | "name" | "email"

const reasonOf = (label: string) =>
  Object.entries(reportReasons).find(
    ([, text]) => text === label
  )?.[0] as ReportReason

export function ReportForm() {
  const page = useSearchParams().get("page") ?? ""
  const [sent, setSent] = React.useState<{ canAnswer: boolean }>()
  const { errors, failure, pending, formProps } = useForm<Fields>({
    validate: (values) =>
      check(values, {
        page: required("Enter the address of the page."),
        reason: required("Pick what’s wrong."),
        message: required("Tell us what you mean."),
        email: (value) => (value.trim() ? email(value) : undefined),
      }),
    submit: async (values) => {
      await sendReport({
        page: values.page.trim(),
        reason: reasonOf(values.reason),
        message: values.message.trim(),
        name: values.name.trim() || undefined,
        email: values.email.trim() || undefined,
      })
      setSent({ canAnswer: values.email.trim() !== "" })
    },
  })

  if (sent) {
    return (
      <Card role="status" className="max-w-190">
        <CardContent>
          <CardTitle>We got your report</CardTitle>
          <p className="mt-2">
            A person will look at it and decide what to do.{" "}
            {sent.canAnswer
              ? "We’ll write to you about what we did and why."
              : "You didn’t leave an email address, so we can’t write back."}
          </p>
          <Link href="/" className={buttonVariants({ className: "mt-5" })}>
            Back to Inklog
          </Link>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="max-w-190">
      <CardContent>
        <Form {...formProps}>
          <FieldGroup>
            <TextField
              name="page"
              label="Address of the page"
              defaultValue={page}
              maxLength={500}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              error={errors.page}
            />
            <SelectField
              name="reason"
              label="What’s wrong?"
              placeholder="Pick one"
              options={Object.values(reportReasons)}
              error={errors.reason}
            />
            <TextAreaField
              name="message"
              label="What do you mean, and why?"
              hint="If it’s about copyright, say which work it is, and that you own it or may act for its owner."
              maxLength={4000}
              error={errors.message}
            />
            <div className="grid items-start gap-5 md:grid-cols-2">
              <TextField
                name="name"
                label="Your name (optional)"
                autoComplete="name"
                maxLength={100}
                error={errors.name}
              />
              <TextField
                name="email"
                type="email"
                label="Your email address (optional)"
                hint="Without it, we can’t tell you what we decided."
                autoComplete="email"
                maxLength={254}
                error={errors.email}
              />
            </div>
            <FormFailure>{failure}</FormFailure>
            <p className="text-sm text-muted-foreground">
              By sending this, you say that it’s correct as far as you know.
              Only Inklog’s admins can read it.
            </p>
            <Button type="submit" disabled={pending} className="w-fit">
              {pending ? "Sending…" : "Send report"}
            </Button>
          </FieldGroup>
        </Form>
      </CardContent>
    </Card>
  )
}
