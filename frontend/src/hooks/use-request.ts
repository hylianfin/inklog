"use client"

import * as React from "react"
import { toast } from "sonner"

import { errorMessage } from "@/lib/api"

/** Runs a one-click change and shows a message at the top if it fails. */
export function useRequest() {
  const [pending, startTransition] = React.useTransition()

  function run(request: () => Promise<void>) {
    startTransition(async () => {
      try {
        await request()
      } catch (error) {
        // One id, so repeated clicks update the message instead of stacking.
        toast.info(errorMessage(error), { id: "request" })
      }
    })
  }

  return { pending, run }
}
