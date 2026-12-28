"use client"

import * as React from "react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

export type Question = {
  title: string
  description: string
  /** What the button that goes through with it says. */
  action: string
  onConfirm: () => void
}

/** Asks before doing something that others notice or that can't be undone. */
export function Confirm({
  trigger,
  ...question
}: Question & { trigger: React.ReactElement }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger render={trigger} />
      <QuestionBox {...question} />
    </AlertDialog>
  )
}

/** The same, opened by something other than a button of its own. */
export function ConfirmDialog({
  open,
  onOpenChange,
  ...question
}: React.ComponentProps<typeof QuestionBox> & {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <QuestionBox {...question} />
    </AlertDialog>
  )
}

function QuestionBox({
  title,
  description,
  action,
  onConfirm,
  finalFocus,
}: Question &
  Pick<React.ComponentProps<typeof AlertDialogContent>, "finalFocus">) {
  return (
    <AlertDialogContent finalFocus={finalFocus}>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogCancel variant="destructive" onClick={onConfirm}>
          {action}
        </AlertDialogCancel>
      </AlertDialogFooter>
    </AlertDialogContent>
  )
}
