const arms = [
  { x: 20, y: 24, width: 17, drop: 10 },
  { x: 47, y: 9, width: 10, drop: 7 },
  { x: 77, y: 20, width: 18, drop: 11 },
  { x: 93, y: 48, width: 9, drop: 6 },
  { x: 80, y: 78, width: 16, drop: 9 },
  { x: 53, y: 92, width: 11, drop: 8 },
  { x: 22, y: 79, width: 15, drop: 9 },
  { x: 7, y: 54, width: 8, drop: 6 },
]

/** Takes its colour from the text colour. `turn` is in degrees. */
export function InkSplat({
  turn = 0,
  className,
}: {
  turn?: number
  className?: string
}) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <g
        fill="currentColor"
        stroke="currentColor"
        strokeLinecap="round"
        transform={`rotate(${turn} 50 50)`}
      >
        {/* Overlapping circles, so that the middle isn't perfectly round. */}
        <circle cx="50" cy="50" r="27" stroke="none" />
        <circle cx="39" cy="42" r="21" stroke="none" />
        <circle cx="61" cy="57" r="22" stroke="none" />
        <circle cx="58" cy="37" r="18" stroke="none" />
        {arms.map(({ x, y, width, drop }) => (
          <g key={`${x},${y}`}>
            <line x1="50" y1="50" x2={x} y2={y} strokeWidth={width} />
            <circle cx={x} cy={y} r={drop} stroke="none" />
          </g>
        ))}
        <circle cx="31" cy="8" r="3" stroke="none" />
        <circle cx="96" cy="66" r="3.5" stroke="none" />
        <circle cx="4" cy="36" r="2.5" stroke="none" />
      </g>
    </svg>
  )
}

/** Where each drip hangs, how wide it is and how far it has run. */
const drips = [
  [60, 22, 30],
  [97, 12, 14],
  [210, 30, 58],
  [262, 14, 22],
  [380, 18, 34],
  [520, 26, 20],
  [562, 16, 46],
  [700, 34, 64],
  [752, 14, 26],
  [860, 20, 16],
  [905, 28, 50],
  [1040, 16, 28],
  [1130, 32, 66],
  [1184, 14, 20],
  [1290, 24, 40],
  [1370, 16, 18],
]
const EDGE = 12
const CURVE = 7

const dripPath =
  `M0 0V${EDGE}` +
  drips
    .map(
      ([x, width, length]) =>
        `H${x - CURVE}Q${x} ${EDGE} ${x} ${EDGE + CURVE}V${EDGE + length}` +
        `a${width / 2} ${width / 2} 0 0 0 ${width} 0V${EDGE + CURVE}` +
        `Q${x + width} ${EDGE} ${x + width + CURVE} ${EDGE}`
    )
    .join("") +
  "H1440V0Z"

/**
 * Ink running down from the top edge of its parent, which has to be positioned
 * and hide what overflows. Narrow screens see the middle of it.
 */
export function InkDrips({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1440 100"
      fill="currentColor"
      aria-hidden="true"
      className={`absolute -top-px left-1/2 w-full min-w-360 -translate-x-1/2 ${className ?? ""}`}
    >
      <path d={dripPath} />
    </svg>
  )
}
