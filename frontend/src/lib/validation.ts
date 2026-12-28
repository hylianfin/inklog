/** Each check returns what's wrong, or undefined when the value is fine. */
type Check = (value: string) => string | undefined

export const required =
  (message: string): Check =>
  (value) =>
    value.trim() ? undefined : message

export const email: Check = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ? undefined
    : "Enter an email address, like name@example.com."

export const HANDLE_LENGTH = 20

// Symbols from the Switch's keyboard. The server has the same list, in the
// backend's `src/users/user.ts`.
const HANDLE = /^[a-z0-9_☆★♡♥♢♦♤♠♧♣♪♫◇◆○●◎□■△▲▽▼♀♂†∞※→←↑↓]{3,20}$/

export const handle: Check = (value) => {
  // Phones add an invisible mark that turns a symbol such as ♥ into an emoji.
  const typed = value.trim().replace(/[\ufe0e\ufe0f]/g, "")
  if (!HANDLE.test(typed)) {
    return "Use 3 to 20 lowercase letters, numbers, underscores or symbols like ☆."
  }
  return /[a-z0-9]/.test(typed)
    ? undefined
    : "Use at least one letter or number."
}

export const newPassword: Check = (value) =>
  value.length >= 8 ? undefined : "Use at least 8 characters."

/** An optional whole number between 0 and `max`. */
export const countUpTo =
  (max: number): Check =>
  (value) =>
    value === "" || (/^\d+$/.test(value) && Number(value) <= max)
      ? undefined
      : `Use a whole number from 0 to ${max.toLocaleString("en-US")}.`

/** An optional web address. */
export const link: Check = (value) =>
  value.trim() === "" ||
  (/^https?:\/\//i.test(value.trim()) && URL.canParse(value.trim()))
    ? undefined
    : "Enter a full address, like https://example.com."

/** The same format the server accepts. Dashes are optional. */
export const replayCode: Check = (value) =>
  value === "" || /^R[0-9A-Z]{3}(-?[0-9A-Z]{4}){3}$/i.test(value.trim())
    ? undefined
    : "Replay codes look like R123-4567-89AB-CDEF."

/** Splits "Kelp#1234". The name itself can have a # too. */
export function parseSplashtag(value: string) {
  const [, name, number] = /^(.{1,32})#([0-9a-z]{1,32})$/iu.exec(value.trim()) ?? []
  return name ? { name, number } : null
}

/** An optional name in the game. */
export const splashtag: Check = (value) =>
  value.trim() === "" || parseSplashtag(value)
    ? undefined
    : "Enter your name and number, like Kelp#1234."

/** Runs one check per field and keeps only the problems. */
export function check<Name extends string>(
  values: Record<Name, string>,
  checks: Partial<Record<Name, Check>>
) {
  const errors: Partial<Record<Name, string>> = {}
  for (const name in checks) {
    const problem = checks[name]?.(values[name] ?? "")
    if (problem) errors[name] = problem
  }
  return errors
}
