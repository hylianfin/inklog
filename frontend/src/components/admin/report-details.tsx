"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { PlayerLink } from "@/components/admin/list-parts"
import { EmptyCard } from "@/components/empty-card"
import { Form, FormFailure, TextAreaField } from "@/components/form-fields"
import { FailedCard, Loading } from "@/components/page-states"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { useApi, useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { useRequest } from "@/hooks/use-request"
import { ApiError, type Report, setHidden, settleReport } from "@/lib/api"
import { dateAndTime } from "@/lib/dates"
import { pageOf, reportReasons } from "@/lib/reports"
import { check, required } from "@/lib/validation"

/** One report: what someone sent, and what was decided about it. */
export function ReportDetails({ id }: { id: string }) {
  const { data, error, mutate } = useApi<Report>(
    `v1/admin/reports/${encodeURIComponent(id)}`
  )

  // With a typo in the address, the server says it's not an id at all.
  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return (
      <EmptyCard
        title="No such report"
        description="Closed reports are deleted after a year."
      />
    )
  }
  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading />
    )
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Received report={data} />
      {data.closedAt ? <Decided report={data} /> : <Decide report={data} />}
    </div>
  )
}

function Received({ report }: { report: Report }) {
  const page = pageOf(report.page)
  const { name, email, handle } = report

  return (
    <Card>
      <CardContent>
        <CardTitle>{reportReasons[report.reason]}</CardTitle>
        <p className="mt-3 leading-[1.6] wrap-anywhere whitespace-pre-line">
          {report.message}
        </p>
        <dl className="mt-5 grid gap-x-8 gap-y-4 border-t pt-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <dt className="text-sm text-muted-foreground">About this page</dt>
            <dd className="font-semibold wrap-anywhere">
              {page ? (
                <Link
                  href={page.href}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {report.page}
                </Link>
              ) : (
                report.page
              )}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">From</dt>
            <dd className="font-semibold wrap-anywhere">
              {name}
              {name && handle && ", "}
              {handle && <PlayerLink handle={handle} />}
              {!name && !handle && "They didn’t say"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Received</dt>
            <dd className="font-semibold">{dateAndTime(report.createdAt)}</dd>
          </div>
          {email && (
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">Email</dt>
              <dd className="font-semibold wrap-anywhere">
                <a
                  href={`mailto:${encodeURIComponent(email)}`}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {email}
                </a>
              </dd>
            </div>
          )}
        </dl>
      </CardContent>
    </Card>
  )
}

function Decide({ report }: { report: Report }) {
  const router = useRouter()
  const { refresh } = useRefresh()
  const { errors, failure, pending, formProps } = useForm<"outcome">({
    validate: (values) =>
      check(values, { outcome: required("Write down what you decided.") }),
    submit: async ({ outcome }) => {
      await settleReport(report.id, outcome.trim())
      await refresh()
      toast.success("Report closed", { id: "report" })
      router.push("/admin/reports")
    },
  })

  return (
    <Card>
      <CardContent>
        <CardTitle>Your decision</CardTitle>
        <HideThem report={report} />
        <Form {...formProps} className="mt-4 grid gap-4">
          <TextAreaField
            name="outcome"
            label="What did you decide, and why?"
            hint={
              report.email
                ? "Only admins see this. Inklog can’t send emails yet, so please write to them yourself."
                : "Only admins see this."
            }
            maxLength={2000}
            rows={5}
            error={errors.outcome}
          />
          <FormFailure>{failure}</FormFailure>
          <Button type="submit" disabled={pending} className="w-fit">
            {pending ? "Closing…" : "Close report"}
          </Button>
        </Form>
      </CardContent>
    </Card>
  )
}

/** A shortcut, for when the report is about someone who isn't on Inklog. */
function HideThem({ report }: { report: Report }) {
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()
  const page = pageOf(report.page)
  if (!page?.isSeenPlayer || !page.name || !page.number) return null
  const { name, number } = page

  return (
    <div className="mt-3 rounded-lg bg-background p-4">
      <p className="text-pretty">
        It’s about someone without an account. If they ask for it, you can take
        their page away.
      </p>
      <Button
        variant="outline"
        disabled={pending}
        className="mt-3 h-auto min-h-11 max-w-full whitespace-normal wrap-anywhere"
        onClick={() =>
          run(async () => {
            await setHidden({ name, number, hidden: true })
            await refresh()
            toast.success(`${name}#${number} is hidden now`, { id: "hidden" })
          })
        }
      >
        Hide {name}#{number}
      </Button>
    </div>
  )
}

function Decided({ report }: { report: Report }) {
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()

  return (
    <Card>
      <CardContent>
        <div className="flex items-center gap-3">
          <CardTitle>The decision</CardTitle>
          <Badge variant="secondary">Closed</Badge>
        </div>
        <p className="mt-3 leading-[1.6] wrap-anywhere whitespace-pre-line">
          {report.outcome}
        </p>
        {report.closedAt && (
          <p className="mt-3 text-sm text-muted-foreground">
            Closed {dateAndTime(report.closedAt)}. It’s deleted a year after
            that.
          </p>
        )}
        <Button
          variant="outline"
          disabled={pending}
          className="mt-4"
          onClick={() =>
            run(async () => {
              await settleReport(report.id, null)
              await refresh()
            })
          }
        >
          Open again
        </Button>
      </CardContent>
    </Card>
  )
}
