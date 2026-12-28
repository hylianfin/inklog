import Link from "next/link"
import { cn } from "cn"

import { PlayerAvatar } from "@/components/player-avatar"
import { ShiftPicture } from "@/components/salmon-run/shift-picture"
import type { FullShift } from "@/lib/api"
import { dateAndTime } from "@/lib/dates"
import { hazard, kingResult, shiftKind, shiftResult } from "@/lib/shifts"

/** Where it was, how far the team got and what the player did in it. */
export function ShiftHeader({ shift }: { shift: FullShift }) {
  const { player } = shift
  const king = kingResult(shift)

  return (
    <section className="relative isolate flex flex-col justify-between gap-62 rounded-xl p-5 text-white md:min-h-125 md:gap-8 md:p-7">
      <ShiftPicture shift={shift} isHeader />

      <div>
        <h1 className="text-3xl font-extrabold tracking-[-0.03em] md:text-[2.5rem] md:leading-[1.1]">
          {shift.stage?.name ?? "Unknown stage"}
        </h1>
        <p className="mt-1 font-semibold md:mt-2.5">
          {[shiftKind(shift) ?? "Salmon Run", hazard(shift)]
            .filter(Boolean)
            .join(", ")}
        </p>
        <time dateTime={shift.playedAt} className="mt-0.5 block">
          {dateAndTime(shift.playedAt)}
        </time>
      </div>

      <div>
        <p
          className={cn(
            "text-[3.25rem] leading-none font-extrabold tracking-[-0.04em] md:text-[4.5rem]",
            shift.cleared ? "text-win" : "text-loss"
          )}
        >
          {shiftResult(shift)}
        </p>
        {king && <p className="mt-1.5 text-lg font-bold">{king}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-x-9 gap-y-5">
          <div className="flex min-w-0 items-center gap-3">
            <PlayerAvatar
              name={player.displayName}
              src={player.avatarUrl ?? undefined}
            />
            <div className="min-w-0">
              <Link
                href={`/players/${player.handle}`}
                className="block truncate font-bold underline-offset-4 hover:underline focus-visible:outline-win"
              >
                {player.displayName}
              </Link>
              <p className="truncate text-sm">
                {shift.title?.name ?? `@${player.handle}`}
              </p>
            </div>
          </div>
          <dl className="grid w-full grid-cols-3 gap-x-3 gap-y-4 sm:flex sm:justify-between lg:ml-auto lg:w-auto lg:gap-x-7">
            <Stat label="Golden eggs" value={shift.goldenEggs} />
            <Stat label="Egg assists" value={shift.goldenAssist} />
            <Stat label="Power eggs" value={shift.powerEggs} />
            <Stat label="Bosses" value={shift.bossesDefeated} />
            <Stat label="Rescues" value={shift.rescues} />
            <Stat label="Deaths" value={shift.rescued} />
          </dl>
        </div>
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: number | null }) {
  if (value === null) return null
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs md:text-sm">{label}</dt>
      <dd className="text-lg font-extrabold tabular-nums md:text-2xl">
        {value.toLocaleString("en-US")}
      </dd>
    </div>
  )
}
