"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"

import { FailedCard, Loading } from "@/components/page-states"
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
import { useApi, useRefresh } from "@/hooks/use-api"
import { useRequest } from "@/hooks/use-request"
import { type ApiKey, resetApiKey } from "@/lib/api"
import { onDay } from "@/lib/dates"
import { uploaders } from "@/lib/nav"

/** The one key everyone has. It stays the same until they reset it. */
export function ApiKeySettings() {
  const { data, error, mutate } = useApi<ApiKey>("auth/api-key")
  const [shown, setShown] = React.useState(false)
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()

  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading className="h-28 p-0" />
    )
  }

  const { key } = data

  return (
    <div className="grid gap-4">
      {key ? (
        <div className="flex flex-wrap items-center gap-3">
          {/* As long hidden as shown, so that nothing moves. */}
          <code
            aria-label={shown ? "Your API key" : "Your API key, hidden"}
            className="rounded-lg bg-secondary px-3 py-2.5 text-sm break-all select-all"
          >
            {shown ? key : "•".repeat(key.length)}
          </code>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShown(!shown)}>
              {shown ? "Hide" : "Show"}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                run(async () => {
                  await navigator.clipboard.writeText(key)
                  toast.success("API key copied", { id: "api-key" })
                })
              }
            >
              Copy
            </Button>
          </div>
        </div>
      ) : (
        <p>Your key can’t be shown any more. Reset it to get a new one.</p>
      )}
      <p className="text-sm text-muted-foreground">
        {data.lastUsedAt
          ? `Last used ${onDay(data.lastUsedAt)}.`
          : "Never used."}{" "}
        <Link
          href={uploaders.href}
          className="font-semibold text-primary underline underline-offset-2"
        >
          How to set up an uploader
        </Link>
      </p>
      <AlertDialog>
        <AlertDialogTrigger
          render={
            <Button variant="outline" disabled={pending} className="w-fit" />
          }
        >
          {pending ? "Resetting…" : "Reset key"}
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset your API key?</AlertDialogTitle>
            <AlertDialogDescription>
              You get a new key, and the old one stops working right away. Apps
              that use it can’t send battles until you give them the new one.
              Battles you already sent stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogCancel
              variant="destructive"
              onClick={() =>
                run(async () => {
                  await resetApiKey()
                  await refresh()
                  setShown(true)
                  toast.success("You have a new API key", { id: "api-key" })
                })
              }
            >
              Reset key
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
