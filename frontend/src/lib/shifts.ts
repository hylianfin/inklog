import type { SalmonShift } from "@/lib/api"

export const shiftHref = ({ id }: Pick<SalmonShift, "id">) =>
  `/salmon-run/${id}`

/** What makes it more than a normal shift, if anything does. */
export function shiftKind(
  shift: Pick<SalmonShift, "isBigRun" | "isEggstraWork" | "isPrivate">
) {
  if (shift.isBigRun) return "Big Run"
  if (shift.isEggstraWork) return "Eggstra Work"
  return shift.isPrivate ? "Private" : null
}

/** "Hazard 120%" */
export const hazard = (shift: Pick<SalmonShift, "dangerRate">) =>
  shift.dangerRate === null ? null : `Hazard ${Math.round(shift.dangerRate)}%`

export const shiftResult = (
  shift: Pick<SalmonShift, "cleared" | "clearWaves">
) =>
  shift.cleared
    ? "Cleared"
    : shift.clearWaves === null
      ? "Disconnected"
      : "Failed"

/** How the wave with the king went, if one came. */
export const kingResult = ({
  king,
  kingDefeated,
}: Pick<SalmonShift, "king" | "kingDefeated">) =>
  king && (kingDefeated ? `Beat ${king.name}` : `Lost to ${king.name}`)

/** Golden while it goes well, and green once the Salmonids win. */
const cleared = ["#ffb629", "#ff951f", "#ff7424", "#f7592a", "#e8442f"]
const lost = "#23957a"
const never = "#17705d"

export type WaveSide = {
  color: string
  quota: number | null
  delivered: number | null
  /** Whether it was played at all. */
  isPlayed: boolean
}

/** Every wave there could have been. None if the game didn't save any. */
export function waveSides(
  shift: Pick<SalmonShift, "eggs" | "clearWaves" | "isEggstraWork">
): WaveSide[] {
  if (shift.eggs.length === 0) return []
  return Array.from({ length: shift.isEggstraWork ? 5 : 3 }, (_, index) => {
    const wave = shift.eggs[index]
    // Someone who left didn't see how the waves after that went.
    const isCleared = index < (shift.clearWaves ?? shift.eggs.length)
    return {
      color: !wave ? never : isCleared ? cleared[index] : lost,
      quota: wave?.quota ?? null,
      delivered: wave?.delivered ?? null,
      isPlayed: !!wave,
    }
  })
}

/** For shifts without waves. */
export const shiftGround = { color: "#1d5f52", deep: "#154a40" }
