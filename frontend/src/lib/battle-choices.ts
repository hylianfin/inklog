import { moodNames } from "@/lib/battles"

export const results = [
  { value: "win", label: "Win" },
  { value: "lose", label: "Loss" },
  { value: "draw", label: "Draw" },
]

export const moods = moodNames.map((label, index) => ({
  value: String(index + 1),
  label,
}))

export const partySizes = [
  { value: "1", label: "Solo" },
  { value: "2", label: "Duo" },
  { value: "3", label: "Trio" },
  { value: "4", label: "Full team" },
]
