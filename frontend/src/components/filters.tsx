"use client"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

/** The value that means "don't filter by this". */
export const ALL = "all"

export function FilterTabs({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <ToggleGroup
      aria-label={label}
      variant="segment"
      value={[value]}
      // Pressing the active tab again would clear it; keep one selected.
      onValueChange={([next]) => next && onChange(next)}
      className="gap-0 bg-secondary p-1"
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function FilterSelect({
  label,
  allLabel,
  options,
  value,
  onChange,
  className,
}: {
  label: string
  allLabel: string
  options: readonly (string | { value: string; label: string })[]
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  const items = [
    { value: ALL, label: allLabel },
    ...options.map((option) =>
      typeof option === "string" ? { value: option, label: option } : option
    ),
  ]

  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => next && onChange(next)}
    >
      <SelectTrigger aria-label={label} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
