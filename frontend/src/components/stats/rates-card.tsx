import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card"
import type { Details } from "@/lib/api"

/** What a player does in a minute, since battles differ in length. */
export function RatesCard({ rates }: { rates: Details["perMinute"] }) {
  const stats = [
    { label: "Kills", value: rates.kill?.toFixed(2) },
    { label: "Deaths", value: rates.death?.toFixed(2) },
    { label: "Assists", value: rates.assist?.toFixed(2) },
    { label: "Specials", value: rates.special?.toFixed(2) },
    { label: "Ink", value: rates.inked && `${Math.round(rates.inked)}p` },
  ].filter(({ value }) => value)
  const shares = [
    { label: "of the team’s kills", value: rates.killShare },
    { label: "of the team’s ink", value: rates.inkShare },
  ].filter(({ value }) => value !== null)
  if (stats.length + shares.length === 0) return null

  return (
    <Card>
      <CardContent className="flex flex-wrap gap-x-14 gap-y-7">
        {stats.length > 0 && (
          <div className="flex-[2_1_420px]">
            <CardTitle>In a minute</CardTitle>
            <CardDescription>
              Knockouts end early, so this is fairer than an average per battle.
            </CardDescription>
            <Numbers items={stats} />
          </div>
        )}
        {shares.length > 0 && (
          <div className="flex-[1_1_260px]">
            <CardTitle>Share of the team</CardTitle>
            <CardDescription>25% is an even share of four.</CardDescription>
            <Numbers
              items={shares.map(({ label, value }) => ({
                label,
                value: `${value}%`,
              }))}
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function Numbers({
  items,
}: {
  items: { label: string; value?: string | number | null }[]
}) {
  return (
    <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
      {items.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="text-3xl font-bold tracking-[-0.02em] tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
