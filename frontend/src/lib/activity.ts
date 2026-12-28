import type { LogEntry } from "@/lib/api"

const methods: Record<string, string> = {
  discord: " with Discord",
  app: " in an app",
}

/** What each kind of entry says. "Player" is for what an admin did. */
const texts: Record<string, (details: Record<string, string>) => string> = {
  "sign-up": ({ method }) => `Signed up${methods[method] ?? ""}`,
  "sign-in": ({ method }) => `Logged in${methods[method] ?? ""}`,
  "sign-in-failed": () => "Wrong password",
  "sign-in-blocked": () => "Too many wrong passwords, logging in was paused",
  "sign-out": () => "Logged out",
  "session-ended": () => "Logged out another browser",
  "sessions-ended": () => "Logged out everywhere else",
  "token-reused": () => "An app was logged out: its access may have been copied",
  "password-changed": () => "Password changed",
  "email-changed": () => "Email address changed",
  "discord-connected": () => "Discord connected",
  "key-reset": () => "API key reset",
  "key-created": ({ name }) => `Uploader key “${name}” made`,
  "key-removed": ({ name }) => `Uploader key “${name}” removed`,
  "profile-public": () => "Profile made public",
  "profile-private": () => "Profile made private",
  "import-started": ({ from }) =>
    from === "file" ? "Import from a file" : "Import from stat.ink",
  "account-deleted": () => "An account was deleted by its owner",
  "player-suspended": ({ player }) => `Suspended @${player}`,
  "player-restored": ({ player }) => `Let @${player} back in`,
  "player-deleted": ({ player }) => `Deleted @${player}`,
  "player-signed-out": ({ player }) => `Logged @${player} out everywhere`,
  "profile-reset": ({ player }) => `Reset the profile of @${player}`,
  "battle-removed": ({ player }) => `Removed a battle of @${player}`,
  "note-removed": ({ player }) => `Removed a note of @${player}`,
  "name-hidden": () => "Hid a player from the search",
  "name-shown": () => "Put a player back in the search",
  "report-closed": () => "Closed a report",
  "report-reopened": () => "Opened a report again",
  "announcement-added": ({ title }) => `Announced “${title}”`,
  "announcement-changed": ({ title }) => `Changed the announcement “${title}”`,
  "announcement-removed": ({ title }) => `Removed the announcement “${title}”`,
  "site-changed": ({ signUps, uploads, notice }) =>
    `Changed the site: sign-ups ${signUps}, uploads ${uploads}, ${
      notice === "yes" ? "with a message" : "no message"
    }`,
}

export const activityText = ({ action, details }: LogEntry) =>
  texts[action]?.(details ?? {}) ?? action.replaceAll("-", " ")

const alarming = new Set(["sign-in-failed", "sign-in-blocked", "token-reused"])

/** Whether it could be someone else trying to get in. */
export const isAlarming = ({ action }: LogEntry) => alarming.has(action)
