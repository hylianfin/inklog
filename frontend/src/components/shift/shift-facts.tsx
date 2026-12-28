import { Card, CardContent, CardTitle } from "@/components/ui/card"
import type { FullShift } from "@/lib/api"

const failReasons: Record<string, string> = {
  wipe_out: "Everyone was splatted",
  time_limit: "Ran out of time",
}

/** The rest of what was saved about a shift. Only shows what it has. */
export function ShiftFacts({
  shift,
  className,
}: {
  shift: FullShift
  className?: string
}) {
  const { scales, jobPoints, note, privateNote } = shift
  const facts = [
    { label: "Length", value: length(shift) },
    {
      label: "What went wrong",
      value: shift.failReason && failReasons[shift.failReason],
    },
    {
      label: "Rank before",
      value: rank(shift.titleBefore, shift.titleExpBefore),
    },
    { label: "Rank after", value: rank(shift.title, shift.titleExp) },
    { label: "Points earned", value: jobPoints && `${jobPoints}p` },
    { label: "Gold scales", value: scales.gold },
    { label: "Silver scales", value: scales.silver },
    { label: "Bronze scales", value: scales.bronze },
  ].filter(({ value }) => value)

  if (facts.length === 0 && !note && !privateNote) return null

  return (
    <Card className={className}>
      <CardContent>
        <CardTitle>Shift information</CardTitle>
        <dl className="mt-3">
          {facts.map(({ label, value }) => (
            <div
              key={label}
              className="flex justify-between gap-4 border-b py-2 last:border-b-0"
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <Note title="Note">{note}</Note>
        <Note title="Private note, only for you">{privateNote}</Note>
      </CardContent>
    </Card>
  )
}

function Note({
  title,
  children,
}: {
  title: string
  children?: string | null
}) {
  if (!children) return null
  return (
    <>
      <h3 className="mt-4 text-muted-foreground">{title}</h3>
      <p className="max-w-160 wrap-anywhere whitespace-pre-line">{children}</p>
    </>
  )
}

const rank = (title: FullShift["title"], points: number | null) =>
  title && [title.name, points].filter((part) => part !== null).join(" ")

/** "7 min" */
function length({ playedAt, endedAt }: FullShift) {
  if (!endedAt) return null
  const minutes = Math.round(
    (new Date(endedAt).getTime() - new Date(playedAt).getTime()) / 60_000
  )
  return minutes > 0 && minutes < 60 ? `${minutes} min` : null
}
