"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { Form, FormFailure, TextField } from "@/components/form-fields"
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
import { Button } from "@/components/ui/button"
import { useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { deleteAccount, type Me } from "@/lib/api"
import { check, required } from "@/lib/validation"

export function DeleteAccount({ me }: { me: Me }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        Delete account
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription>
            Your profile, battles and API key will be gone for good. This can’t be
            undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <DeleteForm me={me} />
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Asks for the password, so that finding an open browser isn't enough. */
function DeleteForm({ me }: { me: Me }) {
  const router = useRouter()
  const { startOver } = useRefresh()
  const { errors, failure, pending, formProps } = useForm<"password">({
    validate: (values) =>
      check(values, {
        password: me.hasPassword
          ? required("Enter your password.")
          : undefined,
      }),
    submit: async ({ password }) => {
      await deleteAccount({ password })
      await startOver()
      router.push("/")
    },
  })

  return (
    <Form {...formProps} className="grid gap-4">
      {me.hasPassword && (
        <TextField
          name="password"
          label="Your password"
          type="password"
          autoComplete="current-password"
          error={errors.password}
        />
      )}
      <FormFailure>{failure}</FormFailure>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep my account</AlertDialogCancel>
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? "Deleting…" : "Delete everything"}
        </Button>
      </AlertDialogFooter>
    </Form>
  )
}
