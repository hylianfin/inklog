import { BattleGrid } from "@/components/battles/battle-card"
import { SectionTitle, SHOWN } from "@/components/player/recent-battles"
import { ShiftCard } from "@/components/salmon-run/shift-card"
import { useApi } from "@/hooks/use-api"
import type { Profile, ShiftPage } from "@/lib/api"
import { count } from "@/lib/battles"
import { timeAgo } from "@/lib/dates"

/** The latest Salmon Run shifts, for players who have any. */
export function RecentShifts({ player }: { player: Profile }) {
  const { data } = useApi<ShiftPage>(
    `v1/players/${player.handle}/shifts?limit=${SHOWN}`
  )
  if (!data || data.totals.total === 0) return null
  const { total, cleared } = data.totals

  return (
    <section aria-labelledby="latest-shifts" className="mt-2">
      <SectionTitle
        id="latest-shifts"
        title="Salmon Run"
        about={`${count(total, "shift", "shifts")}, ${Math.round((cleared / total) * 100)}% cleared`}
        href={player.isMe ? "/salmon-run" : undefined}
      />
      <BattleGrid isRow>
        {data.shifts.map((shift) => (
          <ShiftCard
            key={shift.id}
            shift={shift}
            time={timeAgo(shift.playedAt)}
          />
        ))}
      </BattleGrid>
    </section>
  )
}
