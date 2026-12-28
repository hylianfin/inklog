import { cn } from "cn"

import { count, percent } from "@/lib/battles"

/** One line of a list that compares win rates. */
export function WinBar({
  label,
  battles,
  winRate,
}: {
  label: React.ReactNode
  battles: number
  winRate: number | null
}) {
  return (
    <li>
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{label}</span>
        <span className="font-bold tabular-nums">{percent(winRate)}</span>
      </p>
      <div
        aria-hidden="true"
        className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full",
            (winRate ?? 0) >= 50 ? "bg-win" : "bg-primary"
          )}
          style={{ width: `${winRate ?? 0}%` }}
        />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {count(battles, "battle", "battles")}
      </p>
    </li>
  )
}
