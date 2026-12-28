"use client"

import Link from "next/link"

import { EmptyCard } from "@/components/empty-card"
import { FailedCard, Loading } from "@/components/page-states"
import { ReportLink } from "@/components/report/report-link"
import { ShiftBosses } from "@/components/shift/shift-bosses"
import { ShiftFacts } from "@/components/shift/shift-facts"
import { ShiftHeader } from "@/components/shift/shift-header"
import { ShiftTeam } from "@/components/shift/shift-team"
import { ShiftWaves } from "@/components/shift/shift-waves"
import { buttonVariants } from "@/components/ui/button"
import { useApi } from "@/hooks/use-api"
import { ApiError, type FullShift } from "@/lib/api"
import { shiftHref } from "@/lib/shifts"

/** Everything Inklog knows about one Salmon Run shift. */
export function ShiftView({ id }: { id: string }) {
  const {
    data: shift,
    error,
    mutate,
  } = useApi<FullShift>(`v1/shifts/${encodeURIComponent(id)}`)

  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return (
      <EmptyCard
        title="No such shift"
        description="It may have been deleted, or its player keeps their profile private."
      >
        <Link href="/salmon-run" className={buttonVariants()}>
          Your shifts
        </Link>
      </EmptyCard>
    )
  }
  if (!shift) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <ShiftLoading />
    )
  }

  return (
    <>
      <ShiftHeader shift={shift} />
      <ShiftWaves shift={shift} />
      <ShiftTeam shift={shift} />
      {/* Side by side where they fit, and each full width without the other. */}
      <div className="flex flex-col gap-3 md:gap-4 lg:flex-row lg:items-start">
        <ShiftBosses shift={shift} className="lg:flex-[2_1_0]" />
        <ShiftFacts shift={shift} className="lg:flex-[1_1_0]" />
      </div>
      <ReportLink page={shiftHref(shift)} />
    </>
  )
}

export function ShiftLoading() {
  return (
    <>
      <Loading className="h-90" />
      <Loading className="h-60" />
    </>
  )
}
