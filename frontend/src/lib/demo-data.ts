import type { Shift } from "@/lib/salmon-run"

// Sample shifts, for the Salmon Run designs. No page shows them: the server
// can't store shifts yet.

export const shifts: Shift[] = [
  { id: "s1", day: "Today", time: "19:42", stage: "Marooner’s Bay", hazard: 115, lostOnWave: 1, goldenEggs: 30, rescues: 2, deaths: 3 },
  { id: "s2", day: "Today", time: "16:20", stage: "Bonerattle Arena", hazard: 155, lostOnWave: null, goldenEggs: 22, rescues: 4, deaths: 1 },
  { id: "s3", day: "Today", time: "12:05", stage: "Spawning Grounds", hazard: 140, lostOnWave: 2, goldenEggs: 27, rescues: 1, deaths: 4 },
  { id: "s4", day: "Today", time: "11:48", stage: "Spawning Grounds", hazard: 135, lostOnWave: null, goldenEggs: 31, rescues: 5, deaths: 2 },
  { id: "s5", day: "Yesterday", time: "22:16", stage: "Sockeye Station", hazard: 130, lostOnWave: null, goldenEggs: 26, rescues: 3, deaths: 2 },
  { id: "s6", day: "Yesterday", time: "21:58", stage: "Sockeye Station", hazard: 125, lostOnWave: 3, goldenEggs: 24, rescues: 2, deaths: 5 },
  { id: "s7", day: "Yesterday", time: "20:31", stage: "Gone Fission Hydroplant", hazard: 120, lostOnWave: null, goldenEggs: 19, rescues: 6, deaths: 0 },
  { id: "s8", day: "Yesterday", time: "18:09", stage: "Jammin’ Salmon Junction", hazard: 110, lostOnWave: 2, goldenEggs: 17, rescues: 0, deaths: 4 },
  { id: "s9", day: "Yesterday", time: "17:50", stage: "Jammin’ Salmon Junction", hazard: 105, lostOnWave: null, goldenEggs: 28, rescues: 3, deaths: 1 },
]

export const salmonRun = {
  shifts: 37,
  clearRate: "43.2%",
  recent: shifts.slice(0, 3),
}
