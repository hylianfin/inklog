import { GameIcon, specialKey } from "@/components/game-icon"
import { Card } from "@/components/ui/card"
import type { FullShift, ShiftWave } from "@/lib/api"
import { textOn } from "@/lib/battle-teams"
import { waveSides } from "@/lib/shifts"

const tides = { low: "Low tide", normal: "Normal tide", high: "High tide" }

/** What each wave was like, and the king's at the end if one came. */
export function ShiftWaves({ shift }: { shift: FullShift }) {
  const sides = waveSides(shift)
  if (shift.waves.length === 0) return null

  return (
    <section aria-labelledby="waves">
      <h2 id="waves" className="sr-only">
        Waves
      </h2>
      <ol className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:flex">
        {shift.waves.map((wave, index) => (
          <li key={index} className="min-w-0 lg:flex-1">
            <WaveCard
              title={
                index < sides.length
                  ? `Wave ${index + 1}`
                  : (shift.king?.name ?? "Extra wave")
              }
              // The king's wave has its own colour, as it can't be lost.
              color={sides[index]?.color ?? "#6a1ee6"}
              result={
                index < sides.length
                  ? shift.clearWaves === null
                    ? null
                    : index < shift.clearWaves
                      ? "Cleared"
                      : "Failed"
                  : shift.king && (shift.kingDefeated ? "Beaten" : "Got away")
              }
              wave={wave}
            />
          </li>
        ))}
      </ol>
    </section>
  )
}

function WaveCard({
  title,
  color,
  result,
  wave,
}: {
  title: string
  color: string
  result: string | null
  wave: ShiftWave
}) {
  const { quota, delivered, appearances, specials } = wave
  const facts = [
    { label: "Tide", value: wave.tide && tides[wave.tide] },
    { label: "Event", value: wave.event?.name },
    {
      label: "Hazard",
      value: wave.dangerRate !== null && `${Math.round(wave.dangerRate)}%`,
    },
    { label: "Eggs that appeared", value: appearances },
  ].filter(({ value }) => value || value === 0)

  return (
    <Card className="h-full gap-0 py-0 md:py-0">
      <div
        className="flex items-baseline justify-between gap-3 px-4 py-3"
        style={{ backgroundColor: color, color: textOn(color) }}
      >
        <h3 className="truncate text-lg font-bold">{title}</h3>
        {result && <p className="flex-none text-sm font-semibold">{result}</p>}
      </div>
      <div className="flex flex-1 flex-col px-4 pt-3.5 pb-4">
        {delivered !== null && (
          <p className="text-4xl leading-none font-extrabold tracking-[-0.03em] tabular-nums">
            {delivered}
            <span className="ml-1.5 text-base font-semibold tracking-normal text-muted-foreground">
              {quota === null ? "golden eggs" : `of ${quota} golden eggs`}
            </span>
          </p>
        )}
        <dl className="mt-3">
          {facts.map(({ label, value }) => (
            <div
              key={label}
              className="flex justify-between gap-3 border-t py-1.5 text-sm"
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-bold">{value}</dd>
            </div>
          ))}
          {specials.length > 0 && (
            <div className="flex justify-between gap-3 border-t pt-2 text-sm">
              <dt className="text-muted-foreground">Specials used</dt>
              <dd className="flex flex-wrap justify-end gap-x-2.5 gap-y-1">
                {specials.map(({ key, name, uses }) => (
                  <span key={key} className="flex items-center gap-1 font-bold">
                    <GameIcon
                      kind="specials"
                      name={specialKey(name)}
                      label={name}
                      className="size-5"
                    />
                    {uses}
                  </span>
                ))}
              </dd>
            </div>
          )}
        </dl>
      </div>
    </Card>
  )
}
