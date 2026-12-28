"use client"

import * as React from "react"
import { cn } from "cn"
import { InfoIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

const FieldChange = React.createContext<(name: string) => void>(() => {})

/** A form whose fields report changes to `useForm`. Give it `formProps`. */
export function Form({
  onFieldChange,
  ...props
}: React.ComponentProps<"form"> & { onFieldChange: (name: string) => void }) {
  return (
    <FieldChange value={onFieldChange}>
      <form {...props} />
    </FieldChange>
  )
}

type Shared = {
  name: string
  label: React.ReactNode
  hint?: React.ReactNode
  error?: string
  className?: string
}

/** Ties a field's hint and error to its control for screen readers. */
function useDescription(name: string, hint: React.ReactNode, error?: string) {
  const id = React.useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  return {
    id: `${id}-${name}`,
    hintId,
    errorId,
    describedBy:
      [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined,
  }
}

export function TextField({
  name,
  label,
  hint,
  error,
  className,
  onChange,
  ...props
}: Shared & Omit<React.ComponentProps<typeof Input>, "name">) {
  const onFieldChange = React.use(FieldChange)
  const { id, hintId, errorId, describedBy } = useDescription(name, hint, error)

  return (
    <Field className={className} data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={name}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          onFieldChange(name)
          onChange?.(event)
        }}
        {...props}
      />
      {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  )
}

export function TextAreaField({
  name,
  label,
  hint,
  error,
  className,
  ...props
}: Shared &
  Omit<React.ComponentProps<typeof Textarea>, "name" | "onChange">) {
  const onFieldChange = React.use(FieldChange)
  const { id, hintId, errorId, describedBy } = useDescription(name, hint, error)

  return (
    <Field className={className} data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        name={name}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy}
        onChange={() => onFieldChange(name)}
        {...props}
      />
      {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  )
}

export function ReplayCodeField(
  props: Omit<React.ComponentProps<typeof TextField>, "name" | "label">
) {
  return (
    <TextField
      name="replayCode"
      label="Replay code"
      placeholder="R123-4567-89AB-CDEF"
      autoCapitalize="characters"
      autoComplete="off"
      spellCheck={false}
      maxLength={19}
      {...props}
    />
  )
}

export function SelectField({
  name,
  label,
  hint,
  error,
  className,
  options,
  placeholder,
  defaultValue,
}: Shared & {
  options: readonly string[]
  placeholder: string
  defaultValue?: string
}) {
  const onFieldChange = React.use(FieldChange)
  const { id, hintId, errorId, describedBy } = useDescription(name, hint, error)

  return (
    <Field className={className} data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        name={name}
        defaultValue={defaultValue}
        onValueChange={() => onFieldChange(name)}
      >
        <SelectTrigger
          id={id}
          aria-invalid={!!error || undefined}
          aria-describedby={describedBy}
          className="w-full aria-invalid:ring-0"
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="start">
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  )
}

/** A row of buttons where one can be picked. Pressing it again clears it. */
export function ChoiceField({
  name,
  label,
  hint,
  error,
  className,
  options,
  defaultValue = "",
}: Shared & {
  options: readonly { value: string; label: string }[]
  defaultValue?: string
}) {
  const onFieldChange = React.use(FieldChange)
  const [value, setValue] = React.useState(defaultValue)
  const { id, hintId, errorId, describedBy } = useDescription(name, hint, error)

  return (
    <Field className={className} data-invalid={!!error}>
      <FieldTitle id={id}>{label}</FieldTitle>
      <ToggleGroup
        aria-labelledby={id}
        aria-describedby={describedBy}
        variant="segment"
        value={value ? [value] : []}
        onValueChange={([next]) => {
          setValue(next ?? "")
          onFieldChange(name)
        }}
        className={cn(
          "w-full gap-0 bg-secondary p-1 sm:w-fit!",
          error && "outline outline-destructive"
        )}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className="flex-1 px-2 text-sm sm:px-4.5 sm:text-base"
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <input type="hidden" name={name} value={value} />
      {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  )
}

/** Why the server turned a form down. */
export function FormFailure({ children }: { children?: string }) {
  if (!children) return null
  return (
    <Alert variant="notice">
      <InfoIcon />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  )
}
