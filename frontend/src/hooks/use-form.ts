"use client"

import * as React from "react"

import { errorMessage } from "@/lib/api"

type Errors<Name extends string> = Partial<Record<Name, string>>

/**
 * Selects and button groups keep their value in a hidden input, so for those
 * this moves to the first button of the field instead.
 */
function focusField(form: HTMLFormElement, name: string) {
  const input = form.elements.namedItem(name)
  if (!(input instanceof HTMLElement)) return
  const hidden = input.matches("[type=hidden], [aria-hidden=true]")
  const target = hidden
    ? input.closest("[data-slot=field]")?.querySelector("button")
    : input
  target?.focus()
}

/**
 * Validates a form, focuses the first field with a problem, then submits.
 * `failure` is the reason when the server turned it down.
 */
export function useForm<Name extends string>({
  validate,
  submit,
}: {
  validate: (values: Record<Name, string>) => Errors<Name>
  submit: (values: Record<Name, string>) => Promise<void>
}) {
  const [errors, setErrors] = React.useState<Errors<Name>>({})
  const [failure, setFailure] = React.useState<string>()
  const [pending, startTransition] = React.useTransition()

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form)) as Record<Name, string>
    const found = validate(values)
    setErrors(found)
    setFailure(undefined)

    const [first] = Object.keys(found)
    if (first) {
      focusField(form, first)
      return
    }

    startTransition(async () => {
      try {
        await submit(values)
      } catch (error) {
        setFailure(errorMessage(error))
      }
    })
  }

  /** A field's error goes away as soon as it is changed. */
  const onFieldChange = React.useCallback((name: string) => {
    setErrors((current) => {
      if (!(name in current)) return current
      const rest = { ...current }
      delete rest[name as Name]
      return rest
    })
    setFailure(undefined)
  }, [])

  return {
    errors,
    failure,
    pending,
    // "post" keeps passwords out of the address bar if someone submits before
    // the page's JavaScript has loaded.
    formProps: {
      method: "post",
      noValidate: true,
      onSubmit,
      onFieldChange,
    } as const,
  }
}
