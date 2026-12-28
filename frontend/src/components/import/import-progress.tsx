"use client"

import * as React from "react"
import Link from "next/link"
import { Dialog } from "@base-ui/react/dialog"
import { LoaderCircleIcon } from "lucide-react"

import { FormFailure } from "@/components/form-fields"
import {
  getImport,
  isActive,
  type ImportJob,
} from "@/components/import/import-api"
import { Button, buttonVariants } from "@/components/ui/button"

const EVERY_MS = 1000

const number = (n: number) => n.toLocaleString("en-US")
const battles = (n: number) => `${number(n)} ${n === 1 ? "battle" : "battles"}`

/** Follows an import until it ends. It goes on if the pop-up is closed. */
export function ImportProgress({
  job: started,
  onRetry,
}: {
  job: ImportJob
  onRetry: () => void
}) {
  const [job, setJob] = React.useState(started)
  const active = isActive(job)

  React.useEffect(() => {
    if (!active) return
    let timer: number
    let closed = false
    const poll = async () => {
      // A missed answer isn't a failed import, so just ask again.
      const next = await getImport(started.id).catch(() => null)
      if (closed) return
      if (next) setJob(next)
      timer = window.setTimeout(poll, EVERY_MS)
    }
    timer = window.setTimeout(poll, EVERY_MS)
    return () => {
      closed = true
      window.clearTimeout(timer)
    }
  }, [active, started.id])

  return (
    <div className="mt-4">
      <div role="status">
        <h3 className="flex items-center gap-2.5 text-lg font-bold">
          {active && (
            <LoaderCircleIcon
              aria-hidden="true"
              className="size-5 text-primary motion-safe:animate-spin"
            />
          )}
          {title(job)}
        </h3>
        {active && (
          <p className="mt-1 text-muted-foreground">
            You can close this. The import carries on without it.
          </p>
        )}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3">
        <Count label="Added" value={job.imported} />
        <Count label="Already here" value={job.skipped} />
      </dl>
      {job.invalid > 0 && (
        <p className="mt-3 text-muted-foreground">
          {battles(job.invalid)} couldn’t be read.
        </p>
      )}
      {job.status === "done" && (
        // Closes the pop-up too, for when this is the page behind it.
        <Dialog.Close
          nativeButton={false}
          render={<Link href="/battles" />}
          className={buttonVariants({ className: "mt-5" })}
        >
          See your battles
        </Dialog.Close>
      )}
      {job.status === "failed" && (
        <div className="mt-5 grid justify-items-start gap-4">
          <FormFailure>{job.error ?? "Something went wrong."}</FormFailure>
          <Button onClick={onRetry}>Try again</Button>
        </div>
      )}
    </div>
  )
}

function title(job: ImportJob) {
  switch (job.status) {
    case "queued":
      return "Waiting for its turn"
    case "running":
      return "Importing your battles"
    case "done":
      return job.imported > 0
        ? `${battles(job.imported)} added`
        : "You’re up to date"
    case "failed":
      return "The import stopped"
  }
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse rounded-lg bg-muted px-4 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-bold tabular-nums">{number(value)}</dd>
    </div>
  )
}
