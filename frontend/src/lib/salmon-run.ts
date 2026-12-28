import { count } from "@/lib/battles"

export type Shift = {
  id: string
  day: "Today" | "Yesterday"
  time: string
  stage: string
  /** Hazard level, in percent. */
  hazard: number
  /** Null when all three waves were cleared. */
  lostOnWave: number | null
  goldenEggs: number
  rescues: number
  deaths: number
}

export const cleared = (shift: Shift) => shift.lostOnWave === null

/** "2 cleared, 1 failed" */
export function shiftRecord(shifts: Shift[]) {
  const wins = shifts.filter(cleared).length
  return `${wins} cleared, ${shifts.length - wins} failed`
}

export function summariseShifts(shifts: Shift[]) {
  const total = shifts.length
  const eggs = shifts.reduce((sum, shift) => sum + shift.goldenEggs, 0)

  return {
    total: count(total, "shift", "shifts"),
    clearRate: total
      ? `${Math.round((shifts.filter(cleared).length / total) * 100)}%`
      : "0%",
    goldenEggs: total ? (eggs / total).toFixed(1) : "0",
  }
}
