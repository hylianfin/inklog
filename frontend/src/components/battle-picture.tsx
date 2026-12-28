import { endsOf, fade, InkPicture, Word } from "@/components/ink-picture"
import type { Battle } from "@/lib/api"
import {
  type BattleOutcome,
  groundOf,
  outcomeOf,
  type Side,
  sideText,
} from "@/lib/battle-score"
import { deepen, textOn } from "@/lib/battle-teams"

/**
 * How a battle was decided, as a picture that fills its parent. The teams' inks
 * share it like they shared the battle, and a knockout covers all of it.
 */
export function BattlePicture({
  battle,
  isHeader = false,
}: {
  battle: Pick<Battle, "lobby" | "rule" | "result" | "knockout" | "details">
  /** On a battle's own page, where it's wide on larger screens. */
  isHeader?: boolean
}) {
  const outcome = outcomeOf(battle)

  return (
    <>
      <InkPicture
        {...partsOf(outcome)}
        ground={groundOf(battle)}
        corner={outcome?.kind === "knockout" ? puddle(outcome) : undefined}
        isHeader={isHeader}
      >
        <Words outcome={outcome} lineBreak={isHeader ? "md:hidden" : ""} />
      </InkPicture>
      <p className="sr-only">{describe(outcome)}</p>
    </>
  )
}

function describe(outcome: BattleOutcome | null) {
  if (!outcome) return "No score saved."
  if (outcome.kind === "knockout") return "Won by knockout."
  const { kind, sides } = outcome
  const scores = sides.map((side) => sideText(kind, side)).join(" to ")
  return kind === "turf" ? `Inked: ${scores}.` : `Count: ${scores}.`
}

/** The inks from left to right, and how much of the width each one covers. */
function partsOf(outcome: BattleOutcome | null) {
  if (!outcome) return { inks: [], shares: [] }
  if (outcome.kind === "knockout") {
    return { inks: [outcome.color], shares: [100] }
  }
  const { sides } = outcome
  return { inks: sides.map(({ color }) => color), shares: sharesOf(sides) }
}

/** In percent. However it went, everyone keeps room for their number. */
function sharesOf(sides: Side[]) {
  const total = sides.reduce((sum, { value }) => sum + value, 0)
  const real = sides.map(({ value }) =>
    total > 0 ? (value / total) * 100 : 100 / sides.length
  )
  if (real.length > 2) return real.map((share) => 22 + share * 0.34)
  const first = Math.min(62, Math.max(38, real[0]))
  return [first, 100 - first]
}

function Words({
  outcome,
  lineBreak,
}: {
  outcome: BattleOutcome | null
  lineBreak: string
}) {
  if (!outcome) {
    return (
      <Word at={50} size={7.5} color="#ffffff">
        <span className="tracking-[-0.02em]">No score saved</span>
      </Word>
    )
  }
  if (outcome.kind === "knockout") {
    return (
      <Word at={50} size={25} color={textOn(outcome.color)}>
        Knock
        <br className={lineBreak} />
        out!
      </Word>
    )
  }

  const { kind, sides } = outcome
  const shares = sharesOf(sides)
  const ends = endsOf(shares)
  return sides.map((side, index) => {
    const share = shares[index]
    const word = { at: ends[index] - share / 2, color: textOn(side.color) }
    if (kind === "turf") {
      return (
        <Word key={side.key} {...word} size={Math.min(14.5, share * 0.265)}>
          {side.value.toFixed(1)}
          <span className="text-[0.5em] tracking-normal">%</span>
        </Word>
      )
    }
    const left = `${100 - side.value}`
    const size = Math.min(25, share * 0.5) * (left.length > 2 ? 0.74 : 1)
    return (
      <Word key={side.key} {...word} size={size}>
        {left}
        <span className="block text-[0.36em] leading-[1.1] tracking-normal">
          left
        </span>
      </Word>
    )
  })
}

/** What a knockout left of the other team's ink, in their corner. */
function puddle({ by, other }: Extract<BattleOutcome, { kind: "knockout" }>) {
  const color = deepen(other)
  const stops = fade.map(([at, left]) => {
    const alpha = Math.round(left * 2.55)
    return `${color}${alpha.toString(16).padStart(2, "0")} ${at}%`
  })
  return `radial-gradient(70% 90% at ${by === "our" ? 100 : 0}% 104%, ${stops.join(", ")}), `
}
