// All in the time zone of the browser, so only use these once data has loaded:
// the server renders pages without knowing where the reader is.

const DAY = 24 * 60 * 60 * 1000

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-GB", options)
  return (date: string | Date) => formatter.format(new Date(date))
}

const dayAndMonth = format({ day: "numeric", month: "short" })
const fullDate = format({ day: "numeric", month: "short", year: "numeric" })

/** "26 Dec 2026, 21:07" */
export const dateAndTime = (date: string | Date) =>
  `${fullDate(date)}, ${timeOfDay(date)}`

/** "20:24" */
export const timeOfDay = format({ hour: "2-digit", minute: "2-digit" })

/** "December 2026" */
export const monthAndYear = format({ month: "long", year: "numeric" })

export function startOfToday() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** When the day began that many days ago, for the server. */
export function daysAgo(days: number) {
  const start = startOfToday()
  start.setDate(start.getDate() - days)
  return start.toISOString()
}

/** "Today", "Yesterday", "14 Dec" or "3 Jul 2021" */
export function dayName(date: string | Date) {
  const then = new Date(date)
  const today = startOfToday()
  if (then >= today) return "Today"
  // Not exactly 24 hours before, on the days when the clocks change.
  const yesterday = startOfDay(new Date(today.getTime() - DAY / 2))
  if (then >= yesterday) return "Yesterday"
  return then.getFullYear() === today.getFullYear()
    ? dayAndMonth(then)
    : fullDate(then)
}

/** The same inside a sentence: "today", "yesterday" or "on 14 Dec" */
export function onDay(date: string | Date) {
  const day = dayName(date)
  return /^\d/.test(day) ? `on ${day}` : day.toLowerCase()
}

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate())

/** Turns a plain date, such as "2026-12-21", into "21 Dec". */
export function plainDay(date: string) {
  const [year, month, day] = date.split("-").map(Number)
  return dayAndMonth(new Date(year, month - 1, day))
}

/** This week's Monday, such as "2026-12-21". */
export function thisMonday() {
  const today = startOfToday()
  const monday = new Date(today)
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`
}

export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/** "Just now", "8 min ago", "2 hrs ago", or the day for anything older. */
export function timeAgo(date: string) {
  const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60_000)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? "hr" : "hrs"} ago`
  return dayName(date)
}
