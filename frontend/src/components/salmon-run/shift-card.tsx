import Link from "next/link"
import { cn } from "cn"

import { GoldenEgg } from "@/components/golden-egg"
import { ShiftPicture } from "@/components/salmon-run/shift-picture"
import type { SalmonShift } from "@/lib/api"
import {
  hazard,
  kingResult,
  shiftHref,
  shiftKind,
  shiftResult,
} from "@/lib/shifts"

/** A shift as one picture, like `BattleCard`. It goes in a `BattleGrid`. */
export function ShiftCard({
  shift,
  time,
}: {
  shift: SalmonShift
  /** How the time reads, such as "20:24". */
  time: string
}) {
  const danger = hazard(shift)
  const kind = shiftKind(shift)
  const king = kingResult(shift)

  return (
    <li className="relative isolate flex aspect-5/6 flex-col justify-between gap-20 rounded-xl px-3 py-2.5 text-white md:px-3.5 md:py-3">
      <ShiftPicture shift={shift} />

      <div>
        <p className="truncate text-sm font-bold md:text-base">
          {danger ?? kind ?? "Salmon Run"}
        </p>
        <div className="flex justify-between gap-2 text-xs">
          {danger && kind && <p className="truncate">{kind}</p>}
          <time dateTime={shift.playedAt} className="flex-none tabular-nums">
            {time}
          </time>
        </div>
      </div>

      <div>
        <div className="flex items-end justify-between gap-2">
          <p
            className={cn(
              "text-2xl leading-[1.1] font-extrabold tracking-[-0.03em]",
              shift.cleared ? "text-win" : "text-loss"
            )}
          >
            {shiftResult(shift)}
          </p>
          {shift.goldenEggs !== null && (
            <p className="flex items-center gap-1 font-extrabold tabular-nums">
              <GoldenEgg />
              {shift.goldenEggs}
              <span className="sr-only">golden eggs</span>
            </p>
          )}
        </div>
        <p className="mt-0.5 truncate text-sm font-bold">
          {/* Stretched over the whole card. */}
          <Link
            href={shiftHref(shift)}
            className="underline-offset-4 after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring"
          >
            {shift.stage?.name ?? "Unknown stage"}
          </Link>
        </p>
        {king && <p className="truncate text-xs">{king}</p>}
      </div>
    </li>
  )
}
