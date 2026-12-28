/** How sure to be: 95 times out of 100, the real rate is within the range. */
const Z = 1.96

/**
 * Where someone's real win rate most likely is, in percent. The fewer battles,
 * the wider: 3 wins out of 3 could still be luck. This is the Wilson score
 * interval, which also holds for small numbers.
 */
export function winRange({ wins, losses }: { wins: number; losses: number }) {
  const n = wins + losses
  if (n === 0) return null
  const rate = wins / n
  const middle = (rate + Z ** 2 / (2 * n)) / (1 + Z ** 2 / n)
  const spread =
    (Z * Math.sqrt((rate * (1 - rate)) / n + Z ** 2 / (4 * n ** 2))) /
    (1 + Z ** 2 / n)
  return { low: 100 * (middle - spread), high: 100 * (middle + spread) }
}
