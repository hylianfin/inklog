import { Card, CardContent, CardTitle } from "@/components/ui/card"
import type { FullShift } from "@/lib/api"

/** The boss Salmonids that came, and how many of them went down. */
export function ShiftBosses({
  shift,
  className,
}: {
  shift: FullShift
  className?: string
}) {
  const bosses = shift.bosses.filter(({ appearances }) => appearances > 0)
  if (bosses.length === 0) return null
  const most = Math.max(...bosses.map(({ appearances }) => appearances))

  return (
    <Card className={className}>
      <CardContent>
        <CardTitle>Boss Salmonids</CardTitle>
        <ul className="mt-4 grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
          {bosses.map(
            ({ key, name, appearances, defeated, defeatedByPlayer }) => (
              <li key={key}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate font-bold">{name}</p>
                  <p className="flex-none text-sm tabular-nums">
                    <strong className="font-bold">{defeated}</strong> of{" "}
                    {appearances} beaten
                  </p>
                </div>
                {/* As long as there were many of them, and full as they fell. */}
                <div
                  aria-hidden="true"
                  className="mt-1 h-2.5 overflow-hidden rounded-full bg-secondary"
                  style={{
                    width: `${Math.max(12, (appearances / most) * 100)}%`,
                  }}
                >
                  <div
                    className="h-full rounded-full bg-[#ff7424]"
                    style={{ width: `${(defeated / appearances) * 100}%` }}
                  />
                </div>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {defeatedByPlayer} by {shift.player.displayName}
                </p>
              </li>
            )
          )}
        </ul>
      </CardContent>
    </Card>
  )
}
