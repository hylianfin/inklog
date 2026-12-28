import * as React from "react"
import { cn } from "cn"

import type { Battle } from "@/lib/api"
import {
  type BattleOutcome,
  groundOf,
  outcomeOf,
  type Side,
  sideText,
} from "@/lib/battle-score"
import { deepen, textOn } from "@/lib/battle-teams"

const cardStyle = {
  words: "top-[46%]",
  top: "h-[31%]",
  end: "h-[45%]",
  lineBreak: "",
}
/** A battle's own page: like a card on phones, and wide on larger screens. */
const headerStyle = {
  words: "top-[39%] md:top-[43%] md:[--scale:0.5]",
  top: "h-[30%] md:h-[34%]",
  end: "h-[56%] md:h-[52%]",
  lineBreak: "md:hidden",
}

/**
 * How a battle was decided, as a picture that fills its parent. The teams' inks
 * share it like they shared the battle, and a knockout covers all of it. At the
 * top and the bottom they melt into each other, deep enough for white words.
 */
export function BattlePicture({
  battle,
  isHeader = false,
}: {
  battle: Pick<Battle, "lobby" | "rule" | "result" | "knockout" | "details">
  isHeader?: boolean
}) {
  const outcome = outcomeOf(battle)
  const style = isHeader ? headerStyle : cardStyle
  const ground = groundOf(battle)
  const { inks, shares } = partsOf(outcome)
  const deep = outcome ? melted(inks, shares) : ground.deep

  return (
    <>
      <div
        aria-hidden="true"
        className="@container absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
        style={{ backgroundColor: inks.at(-1) ?? ground.color }}
      >
        <Inks inks={inks} shares={shares} isHeader={isHeader} />
        <div className="absolute inset-0 bg-[url(/images/battle-backdrop.svg)] bg-cover bg-center" />
        {/* These two reach past the edge, or a line of bright ink shows there. */}
        <div
          className={cn("absolute inset-x-0 -top-px", style.top)}
          style={{
            background: deep,
            mask: `${eased("to bottom", 28)} no-repeat`,
          }}
        />
        <div
          className={cn("absolute inset-x-0 -bottom-px", style.end)}
          style={{
            background:
              outcome?.kind === "knockout" ? puddle(outcome) + deep : deep,
            mask: `${eased("to top", 42)} no-repeat`,
          }}
        />
        <div className={cn("absolute inset-x-0 [--scale:1]", style.words)}>
          <Words outcome={outcome} lineBreak={style.lineBreak} />
        </div>
      </div>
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

/** Where each share ends, such as 62 and 100. */
const endsOf = (shares: number[]) =>
  shares.map((_, index) =>
    shares.slice(0, index + 1).reduce((sum, share) => sum + share, 0)
  )

/** All inks but the last, which lies below them. The first one is on top. */
function Inks({
  inks,
  shares,
  isHeader,
}: {
  inks: string[]
  shares: number[]
  isHeader: boolean
}) {
  const ends = endsOf(shares)
  return inks
    .slice(0, -1)
    .map((color, index) => (
      <div
        key={index}
        className={cn(
          "absolute inset-y-0 left-0 [--wave:7cqw]",
          isHeader && "md:[--wave:3.5cqw]"
        )}
        style={{ width: `${ends[index]}%`, color }}
      >
        <div className="absolute inset-y-0 right-(--wave) left-0 bg-current" />
        <svg
          viewBox="0 0 48 330"
          preserveAspectRatio="none"
          fill="currentColor"
          className="absolute top-0 -right-(--wave) h-full w-[calc(var(--wave)*2+1px)]"
        >
          <path d="M-3 -30H24C26.6 -20.4 38.8 -0.4 37 18C35.2 36.4 14.4 44 15 62C15.6 80 39.4 90 40 108C40.6 126 19.6 134.4 18 152C16.4 169.6 33 178.4 32 196C31 213.6 11.8 221.6 13 240C14.2 258.4 36.6 269.2 38 288C39.4 306.8 21.6 317.6 20 334C18.4 350.4 28 362.8 30 370H-3Z" />
        </svg>
      </div>
    ))
    .reverse()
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
      <Word at={50} size={27} color={textOn(outcome.color)}>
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

/** `at` is in percent, and `size` in hundredths of the picture's width. */
function Word({
  at,
  size,
  color,
  children,
}: {
  at: number
  size: number
  color: string
  children: React.ReactNode
}) {
  return (
    <p
      className="absolute -translate-1/2 text-center leading-[0.92] font-extrabold tracking-[-0.05em] whitespace-nowrap tabular-nums"
      style={{
        left: `${at}%`,
        fontSize: `calc(var(--scale) * ${size}cqw)`,
        color,
      }}
    >
      {children}
    </p>
  )
}

/** Where a fade is, and how much is left there, both in percent. */
const fade = [
  [0, 100],
  [18, 98],
  [34, 88],
  [50, 66],
  [66, 38],
  [80, 16],
  [91, 4],
  [100, 0],
]

/** Solid up to `from`. Eased, so that there's no line where it ends. */
const eased = (direction: string, from: number) =>
  `linear-gradient(${direction}, ${fade
    .map(
      ([at, left]) =>
        `rgb(0 0 0 / ${left}%) ${from + ((100 - from) * at) / 100}%`
    )
    .join(", ")})`

/** Deep versions of the inks, running into each other from left to right. */
function melted(inks: string[], shares: number[]) {
  const deep = inks.map(deepen)
  if (deep.length < 2) return deep[0]
  const ends = endsOf(shares)
  const meetings = deep
    .slice(1)
    .flatMap((color, index) => [
      `${deep[index]} ${ends[index] - 16}%`,
      `${color} ${ends[index] + 16}%`,
    ])
  return `linear-gradient(98deg, ${meetings.join(", ")})`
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
