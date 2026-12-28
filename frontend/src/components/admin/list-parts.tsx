"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "cn"
import { EllipsisIcon, SearchIcon } from "lucide-react"

import { ConfirmDialog, type Question } from "@/components/admin/confirm"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Table } from "@/components/ui/table"

/** The card around a table. */
export function TableCard({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <Card className="py-2 md:py-2.5 md:[--card-spacing:--spacing(6)]">
      <CardContent>
        <Table
          aria-label={label}
          className="[&_td]:px-3 [&_th]:px-3 [&_:is(td,th):first-child]:pl-0 [&_:is(td,th):last-child]:pr-0"
        >
          {children}
        </Table>
      </CardContent>
    </Card>
  )
}

/** The column that takes the space the others leave, and cuts off long text. */
export const mainCell = "w-full max-w-0"

/** Tells the list what to look for once someone stops typing for a moment. */
export function SearchField({
  label,
  placeholder,
  maxLength,
  value,
  onSearch,
}: {
  label: string
  placeholder: string
  maxLength: number
  /** What the list looks for now. */
  value: string
  onSearch: (text: string) => void
}) {
  const input = React.useRef<HTMLInputElement>(null)
  const asked = React.useRef(value)
  const timer = React.useRef<number>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  // Going back can change it too, and then the field has to follow.
  React.useEffect(() => {
    if (value === asked.current) return
    asked.current = value
    if (input.current) input.current.value = value
  }, [value])

  return (
    <div className="relative w-full sm:w-80">
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted-foreground"
      />
      <Input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        defaultValue={value}
        onChange={({ target }) => {
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => {
            asked.current = target.value.trim()
            onSearch(asked.current)
          }, 250)
        }}
        className="pl-11"
      />
    </div>
  )
}

/** A player's handle, which leads to their account in the admin area. */
export function PlayerLink({
  handle,
  className,
}: {
  handle: string
  className?: string
}) {
  return (
    <Link
      href={`/admin/players/${handle}`}
      className={cn(
        "font-semibold text-primary underline-offset-4 hover:underline",
        className
      )}
    >
      @{handle}
    </Link>
  )
}

/** What can be done with one row, behind a button. Each one asks first. */
export function RowMenu({
  label,
  disabled,
  actions,
}: {
  label: string
  disabled: boolean
  actions: Question[]
}) {
  const [asked, setAsked] = React.useState<Question>()
  const [open, setOpen] = React.useState(false)
  const trigger = React.useRef<HTMLButtonElement>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              ref={trigger}
              variant="ghost"
              size="icon"
              aria-label={label}
              disabled={disabled}
            />
          }
        >
          <EllipsisIcon className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {actions.map((question) => (
            <DropdownMenuItem
              key={question.action}
              variant="destructive"
              onClick={() => {
                setAsked(question)
                setOpen(true)
              }}
            >
              {question.action}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {asked && (
        <ConfirmDialog
          {...asked}
          open={open}
          onOpenChange={setOpen}
          finalFocus={trigger}
        />
      )}
    </>
  )
}
