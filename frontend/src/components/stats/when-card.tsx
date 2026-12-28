import { WinBar } from "@/components/stats/win-bar"
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card"
import type { SessionPart, TimeOfDay } from "@/lib/api"

const timeNames: Record<number, string> = {
  0: "Night, 0:00 to 6:00",
  6: "Morning, 6:00 to 12:00",
  12: "Afternoon, 12:00 to 18:00",
  18: "Evening, 18:00 to 0:00",
}
const partNames: Record<number, string> = {
  1: "Battles 1 to 5",
  6: "Battles 6 to 10",
  11: "Battles 11 to 15",
  16: "After 15 battles",
}

/** When it goes well: at which time of day, and how far into a session. */
export function WhenCard({
  times,
  sessions,
}: {
  times: TimeOfDay[]
  sessions: SessionPart[]
}) {
  return (
    <div className="grid gap-3 md:gap-4 lg:grid-cols-2">
      <Card>
        <CardContent>
          <CardTitle>Time of day</CardTitle>
          <CardDescription>
            In your time zone. Differences of a few percent are mostly luck.
          </CardDescription>
          <ul className="mt-4 grid gap-4">
            {times.map((time) => (
              <WinBar
                key={time.fromHour}
                label={timeNames[time.fromHour]}
                battles={time.battles}
                winRate={time.winRate}
              />
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <CardTitle>In one sitting</CardTitle>
          <CardDescription>
            How it goes the longer a session lasts. An hour’s break starts a new
            one.
          </CardDescription>
          <ul className="mt-4 grid gap-4">
            {sessions.map((part) => (
              <WinBar
                key={part.fromBattle}
                label={partNames[part.fromBattle]}
                battles={part.battles}
                winRate={part.winRate}
              />
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
