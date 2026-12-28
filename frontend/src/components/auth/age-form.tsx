"use client"

import {
  Form,
  FormFailure,
  SelectField,
  TextField,
} from "@/components/form-fields"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useForm } from "@/hooks/use-form"
import { checkAge } from "@/lib/api"
import { check, required } from "@/lib/validation"

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

const birthYear = (value: string) =>
  /^\d{4}$/.test(value.trim()) &&
  Number(value) >= 1900 &&
  Number(value) <= new Date().getFullYear()
    ? undefined
    : "Enter the year with four digits."

/** Doesn't say which answers are fine, so that nobody is tempted to make one up. */
export function AgeForm({ onAnswer }: { onAnswer: (allowed: boolean) => void }) {
  const { errors, failure, pending, formProps } = useForm<"month" | "year">({
    validate: (values) =>
      check(values, { month: required("Pick a month."), year: birthYear }),
    submit: async ({ month, year }) => {
      const { allowed } = await checkAge({
        month: months.indexOf(month) + 1,
        year: Number(year),
      })
      onAnswer(allowed)
    },
  })

  return (
    <Form {...formProps}>
      <FieldGroup>
        <div>
          <h2 className="text-xl font-bold tracking-[-0.01em]">
            When were you born?
          </h2>
          <p className="mt-1 text-muted-foreground">
            We only use this to check your age, and don’t save it.
          </p>
        </div>
        <div className="grid grid-cols-2 items-start gap-3">
          <SelectField
            name="month"
            label="Month"
            placeholder="Month"
            options={months}
            error={errors.month}
          />
          <TextField
            name="year"
            label="Year"
            inputMode="numeric"
            autoComplete="bday-year"
            maxLength={4}
            error={errors.year}
          />
        </div>
        <FormFailure>{failure}</FormFailure>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "One moment…" : "Continue"}
        </Button>
      </FieldGroup>
    </Form>
  )
}
