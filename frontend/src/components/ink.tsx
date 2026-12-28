/**
 * The edge of ink that comes from the left, as a slow wave. Stretch it to the
 * height of the ink. Flip it for ink that comes from the right.
 */
export function InkEdge({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 330"
      preserveAspectRatio="none"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M-3 -30H24C26.6 -20.4 38.8 -0.4 37 18C35.2 36.4 14.4 44 15 62C15.6 80 39.4 90 40 108C40.6 126 19.6 134.4 18 152C16.4 169.6 33 178.4 32 196C31 213.6 11.8 221.6 13 240C14.2 258.4 36.6 269.2 38 288C39.4 306.8 21.6 317.6 20 334C18.4 350.4 28 362.8 30 370H-3Z" />
    </svg>
  )
}
