import * as React from "react"
import { cn } from "cn"

import { InkEdge } from "@/components/ink"
import { deepen } from "@/lib/battle-teams"

const cardStyle = {
  words: "top-[46%]",
  top: "h-[31%]",
  end: "h-[45%]",
}
/** A battle's own page: like a card on phones, and wide on larger screens. */
const headerStyle = {
  words: "top-[39%] md:top-[43%] md:[--scale:0.5]",
  top: "h-[30%] md:h-[34%]",
  end: "h-[56%] md:h-[52%]",
}

/**
 * Inks that share a picture from left to right, filling its parent. At the top
 * and the bottom they melt into each other, deep enough for white words.
 */
export function InkPicture({
  inks,
  shares,
  ground,
  corner = "",
  isHeader = false,
  children,
}: {
  inks: string[]
  /** How much of the width each ink covers, in percent. */
  shares: number[]
  /** What it's painted on without any ink, and the same colour further down. */
  ground: { color: string; deep: string }
  /** More backgrounds for the bottom, on top of the melted inks. */
  corner?: string
  isHeader?: boolean
  /** The `Word`s in the middle. */
  children: React.ReactNode
}) {
  const style = isHeader ? headerStyle : cardStyle
  const deep = inks.length > 0 ? melted(inks, shares) : ground.deep

  return (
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
          background: corner + deep,
          mask: `${eased("to top", 42)} no-repeat`,
        }}
      />
      <div className={cn("absolute inset-x-0 [--scale:1]", style.words)}>
        {children}
      </div>
    </div>
  )
}

/** Where each share ends, such as 62 and 100. */
export const endsOf = (shares: number[]) =>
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
        <InkEdge className="absolute top-0 -right-(--wave) h-full w-[calc(var(--wave)*2+1px)]" />
      </div>
    ))
    .reverse()
}

/** `at` is in percent, and `size` in hundredths of the picture's width. */
export function Word({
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
export const fade = [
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
