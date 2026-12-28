import { InkPicture, Word } from "@/components/ink-picture"
import type { SalmonShift } from "@/lib/api"
import { textOn } from "@/lib/battle-teams"
import { shiftGround, waveSides, type WaveSide } from "@/lib/shifts"

/**
 * How far a shift got, as a picture that fills its parent: a strip of ink for
 * each wave, with the golden eggs the team brought in.
 */
export function ShiftPicture({
  shift,
  isHeader = false,
}: {
  shift: Pick<SalmonShift, "eggs" | "clearWaves" | "isEggstraWork">
  /** On a shift's own page, where it's wide on larger screens. */
  isHeader?: boolean
}) {
  const waves = waveSides(shift)
  const share = 100 / waves.length

  return (
    <>
      <InkPicture
        inks={waves.map(({ color }) => color)}
        shares={waves.map(() => share)}
        ground={shiftGround}
        isHeader={isHeader}
      >
        {waves.length === 0 ? (
          <Word at={50} size={7.5} color="#ffffff">
            <span className="tracking-[-0.02em]">No waves saved</span>
          </Word>
        ) : (
          waves.map(
            ({ color, quota, delivered, isPlayed }, index) =>
              isPlayed && (
                <Word
                  key={index}
                  at={share * (index + 0.5)}
                  size={share * 0.48}
                  color={textOn(color)}
                >
                  {delivered ?? "–"}
                  {quota !== null && (
                    <span className="mt-[0.15em] block text-[0.42em] leading-[1.1] tracking-normal">
                      of {quota}
                    </span>
                  )}
                </Word>
              )
          )
        )}
      </InkPicture>
      <p className="sr-only">{describe(waves)}</p>
    </>
  )
}

function describe(waves: WaveSide[]) {
  const played = waves.filter(({ isPlayed }) => isPlayed)
  if (played.length === 0) return "No waves saved."
  return played
    .map(
      ({ delivered, quota }, index) =>
        `Wave ${index + 1}: ${delivered ?? "unknown"}${quota === null ? "" : ` of ${quota}`} golden eggs.`
    )
    .join(" ")
}
