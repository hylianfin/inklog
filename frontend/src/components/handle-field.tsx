"use client"

import * as React from "react"

import { TextField } from "@/components/form-fields"
import { HANDLE_LENGTH } from "@/lib/validation"

/** The ones players use most in their names. More are allowed. */
const symbols = [
  { symbol: "☆", name: "white star" },
  { symbol: "★", name: "black star" },
  { symbol: "♡", name: "white heart" },
  { symbol: "♥", name: "black heart" },
  { symbol: "♪", name: "note" },
  { symbol: "♫", name: "two notes" },
  { symbol: "◇", name: "white diamond" },
  { symbol: "◆", name: "black diamond" },
  { symbol: "○", name: "white circle" },
  { symbol: "●", name: "black circle" },
  { symbol: "∞", name: "infinity" },
  { symbol: "†", name: "dagger" },
]

/** Puts a symbol where the cursor is, as if it had been typed. */
function type(symbol: string, input: HTMLInputElement) {
  const start = input.selectionStart ?? input.value.length
  const end = input.selectionEnd ?? start
  if (input.value.length - (end - start) < HANDLE_LENGTH) {
    input.setRangeText(symbol, start, end, "end")
    input.dispatchEvent(new Event("input", { bubbles: true }))
  }
  input.focus()
}

/** A handle, with buttons for the symbols a keyboard doesn't have. */
export function HandleField({
  hint,
  error,
  defaultValue,
}: {
  hint: string
  error?: string
  defaultValue?: string
}) {
  const field = React.useRef<HTMLDivElement>(null)

  return (
    <div ref={field} className="grid content-start gap-2">
      <TextField
        name="handle"
        label="Handle"
        hint={hint}
        defaultValue={defaultValue}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="off"
        maxLength={HANDLE_LENGTH}
        error={error}
      />
      <div role="group" aria-label="Add a symbol" className="flex flex-wrap gap-1">
        {symbols.map(({ symbol, name }) => (
          <button
            key={symbol}
            type="button"
            aria-label={name}
            title={`Add ${symbol}`}
            onClick={() => {
              const input = field.current?.querySelector("input")
              if (input) type(symbol, input)
            }}
            className="size-9 cursor-pointer rounded-md bg-secondary text-lg leading-none transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {symbol}
          </button>
        ))}
      </div>
    </div>
  )
}
