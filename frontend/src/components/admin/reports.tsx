"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"

import { EmptyCard } from "@/components/empty-card"
import { FilterTabs } from "@/components/filters"
import { Form, FormFailure, TextAreaField } from "@/components/form-fields"
import { FailedCard, Loading } from "@/components/page-states"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useApi, useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { useRequest } from "@/hooks/use-request"
import { type Report, setHidden, settleReport } from "@/lib/api"
import { dateAndTime } from "@/lib/dates"
import { pageOf, reportReasons } from "@/lib/reports"
import { check, required } from "@/lib/validation"

const filters = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
]

/** What visitors reported, and what was decided about it. */
export function Reports() {
  const [filter, setFilter] = React.useState("open")
  const { data, error, mutate } = useApi<Report[]>(
    `v1/admin/reports?open=${filter === "open"}`
  )

  return (
    <>
      <div>
        <FilterTabs
          label="Which reports"
          options={filters}
          value={filter}
          onChange={setFilter}
        />
      </div>
      {!data ? (
        error ? (
          <FailedCard error={error} onRetry={() => mutate()} />
        ) : (
          <Loading />
        )
      ) : data.length === 0 ? (
        <EmptyCard
          title={filter === "open" ? "No open reports" : "No closed reports"}
          description="What visitors send with the report form shows up here."
        />
      ) : (
        <ul className="grid gap-3 md:gap-4">
          {data.map((report) => (
            <li key={report.id}>
              <ReportCard report={report} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function ReportCard({ report }: { report: Report }) {
  const page = pageOf(report.page)
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()

  return (
    <Card>
      <CardContent className="grid gap-x-10 gap-y-4 md:grid-cols-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge variant="secondary">{reportReasons[report.reason]}</Badge>
            <time
              dateTime={report.createdAt}
              className="text-sm text-muted-foreground"
            >
              {dateAndTime(report.createdAt)}
            </time>
          </p>
          <p className="mt-3 wrap-anywhere whitespace-pre-line">
            {report.message}
          </p>
          <p className="mt-3 wrap-anywhere">
            About{" "}
            {page ? (
              <Link
                href={page.href}
                className="font-semibold text-primary underline underline-offset-4"
              >
                {report.page}
              </Link>
            ) : (
              report.page
            )}
          </p>
          <Sender report={report} />
        </div>
        <div className="grid content-start gap-4">
          {!report.closedAt && page?.isSeenPlayer && page.name && page.number && (
            <Button
              variant="outline"
              disabled={pending}
              className="h-auto min-h-11 w-fit whitespace-normal"
              onClick={() =>
                run(async () => {
                  const { name, number } = page
                  if (!name || !number) return
                  await setHidden({ name, number, hidden: true })
                  await refresh()
                  toast.success(`${name}#${number} is hidden now`, {
                    id: "hidden",
                  })
                })
              }
            >
              Hide {page.name}#{page.number}
            </Button>
          )}
          {report.closedAt ? (
            <div>
              <p className="text-sm text-muted-foreground">
                Closed {dateAndTime(report.closedAt)}
              </p>
              <p className="mt-1 wrap-anywhere whitespace-pre-line">
                {report.outcome}
              </p>
              <Button
                variant="outline"
                disabled={pending}
                className="mt-3"
                onClick={() =>
                  run(async () => {
                    await settleReport(report.id, null)
                    await refresh()
                  })
                }
              >
                Open again
              </Button>
            </div>
          ) : (
            <CloseForm report={report} />
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function Sender({ report: { name, email, handle } }: { report: Report }) {
  if (!name && !email && !handle) {
    return (
      <p className="mt-1 text-sm text-muted-foreground">
        They didn’t say who they are.
      </p>
    )
  }
  return (
    <p className="mt-1 text-sm wrap-anywhere text-muted-foreground">
      From {[name, handle && `@${handle}`].filter(Boolean).join(", ")}
      {email && (
        <>
          {(name || handle) && ", "}
          <a
            href={`mailto:${encodeURIComponent(email)}`}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            {email}
          </a>
        </>
      )}
    </p>
  )
}

function CloseForm({ report }: { report: Report }) {
  const { refresh } = useRefresh()
  const { errors, failure, pending, formProps } = useForm<"outcome">({
    validate: (values) =>
      check(values, { outcome: required("Write down what you decided.") }),
    submit: async ({ outcome }) => {
      await settleReport(report.id, outcome.trim())
      await refresh()
      toast.success("Report closed", { id: "report" })
    },
  })

  return (
    <Form {...formProps} className="grid gap-3">
      <TextAreaField
        name="outcome"
        label="What did you decide, and why?"
        hint={
          report.email
            ? "Only admins see this. Inklog can’t send emails yet, so please write to them yourself."
            : "Only admins see this."
        }
        maxLength={2000}
        error={errors.outcome}
      />
      <FormFailure>{failure}</FormFailure>
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Closing…" : "Close report"}
      </Button>
    </Form>
  )
}
