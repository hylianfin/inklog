/** Everything the pages ask Inklog's server goes through this file. */

import type { GameSlug } from "@/lib/games"

export class ApiError extends Error {
  constructor(
    message: string,
    /** The HTTP status, or 0 when the server didn't answer. */
    readonly status: number
  ) {
    super(message)
    this.name = "ApiError"
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE"

/** Sends a request, and throws the server's explanation if it says no. */
export async function request<T = void>(
  method: Method,
  path: string,
  body?: unknown
): Promise<T> {
  const isFile = body instanceof Blob
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body
      ? {
          "Content-Type": isFile
            ? "application/octet-stream"
            : "application/json",
        }
      : undefined,
    body: isFile || !body ? (body as Blob | undefined) : JSON.stringify(body),
  }).catch(() => null)

  const answer = await response?.json().catch(() => null)
  if (response?.ok) return answer
  const message = [
    answer?.message ??
      (response?.status === 413
        ? "That file is too big to upload here."
        : "Inklog’s server didn’t answer. Please try again."),
  ]
  throw new ApiError(message.flat().join(". "), response?.status ?? 0)
}

export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again."
}

export const isLoggedOut = (error: unknown) =>
  error instanceof ApiError && error.status === 401

export const isMissing = (error: unknown) =>
  error instanceof ApiError && error.status === 404

// What the server sends

/** A weapon, stage or mode. */
export type Named = { key: string; name: string }

export type Profile = {
  handle: string
  displayName: string
  avatarUrl: string | null
  bio: string | null
  isPublic: boolean
  joinedAt: string
  battles: number
  /** Only has the games they have battles of. */
  battlesByGame: Partial<Record<GameSlug, number>>
  followers: number
  following: number
  isFollowing: boolean
  isMe: boolean
}

export type Me = Profile & {
  email: string
  /** Their name in the game, if they filled it in. */
  splashtag: Splashtag | null
  role: "player" | "admin"
  hasPassword: boolean
  hasDiscord: boolean
}

export type Battle = {
  id: string
  game: GameSlug
  lobby: Named | null
  rule: Named | null
  stage: Named | null
  weapon: Named | null
  result: "win" | "lose" | "draw" | "exempted_lose" | null
  knockout: boolean | null
  kill: number | null
  assist: number | null
  death: number | null
  inked: number | null
  playedAt: string
  /** Left out for battles found through someone's Splashtag. */
  replayCode?: string | null
  details?: TeamScores
}

/** How each team did. A battle that was cut short doesn't say. */
export type TeamScores = {
  /** The share of the stage it inked, in Turf War. */
  ourTeamPercent?: number
  theirTeamPercent?: number
  thirdTeamPercent?: number
  /** How far it got in the other modes, up to 100. */
  ourTeamCount?: number
  theirTeamCount?: number
  /** The ink's colour, such as "343bc4ff". */
  ourTeamColor?: string
  theirTeamColor?: string
  thirdTeamColor?: string
}

/** Who a player is on Inklog. */
export type Account = PublicBattle["player"]

/** A weapon with the names of what comes with it. */
export type WeaponKit = Named & { sub: string | null; special: string | null }

/** The abilities on one piece of gear. Battles don't say which piece it was. */
export type Gear = {
  /** Only in battles from Inklog's own uploader. */
  name?: string
  primary?: string
  /** Null for a slot that is locked or empty. */
  secondary: (string | null)[]
}

export type BattlePlayer = {
  team: "our" | "their" | "third"
  isMe: boolean
  /** The other players' names are only sent to the battle's owner. */
  name: string | null
  number: string | null
  splashtagTitle: string | null
  /** Set for players on Inklog with a public profile. */
  account: Account | null
  weapon: WeaponKit | null
  kill: number | null
  assist: number | null
  death: number | null
  special: number | null
  inked: number | null
  disconnected: boolean
  gears: Partial<Record<"headgear" | "clothing" | "shoes", Gear>> | null
}

/** Everything about one battle. Which details it has depends on the mode. */
export type FullBattle = Omit<PublicBattle, "weapon" | "details"> & {
  weapon: WeaponKit | null
  special: number | null
  medals: string[]
  rankAfter: string | null
  xPowerBefore: number | null
  xPowerAfter: number | null
  tags: string[]
  replayCode: string | null
  partySize: number | null
  note: string | null
  linkUrl: string | null
  endedAt: string | null
  /** From 1 (tilted) to 5 (great). Only sent to the battle's owner. */
  mood?: number | null
  privateNote?: string | null
  /** How it got here. "manual" is a battle logged by hand. */
  source?: "upload" | "manual" | "statink_file" | "statink_api"
  details: TeamScores & {
    ourTeamInked?: number
    theirTeamInked?: number
    thirdTeamInked?: number
    rankBefore?: string
    rankBeforeSPlus?: number
    rankAfterSPlus?: number
    rankExpChange?: number
    rankUpBattle?: boolean
    challengeWin?: number
    challengeLose?: number
    bankaraPowerBefore?: number
    bankaraPowerAfter?: number
    festPower?: number
    eventPower?: number
    eventName?: string
    leaguePower?: number
    /** The game's estimate of how strong everyone was. */
    rankedPower?: number
    ourTeamTheme?: string
    theirTeamTheme?: string
    thirdTeamTheme?: string
  }
  players: BattlePlayer[]
}

/** A battle in a list of several players' battles. */
export type PublicBattle = Battle & {
  player: { handle: string; displayName: string; avatarUrl: string | null }
}

export type BattlePage = { battles: Battle[]; nextCursor: string | null }

/** Totals and averages over some battles. An average is null without any. */
export type Totals = {
  battles: number
  wins: number
  losses: number
  winRate: number | null
  killRatio: number | null
  avgKill: number | null
  avgDeath: number | null
  avgAssist: number | null
  avgSpecial: number | null
  avgInked: number | null
}

/** Totals for one weapon, stage or mode. */
export type Breakdown = Named & Totals

/** Totals for the week that starts on `start`, such as "2026-12-21". */
export type Week = Totals & { start: string }

/**
 * How someone compares to the others in their battles: 1 is the same as their
 * average, and 2 is the most there is. Null without battles to compare.
 */
export type BattleScore = {
  battles: number
  score: number | null
  /** The score over the latest battles. */
  recentScore: number | null
  kills: number | null
  survival: number | null
  specials: number | null
  ink: number | null
}

export type Details = {
  score: BattleScore
  perMinute: Record<
    | "kill"
    | "assist"
    | "death"
    | "special"
    | "inked"
    // Percentages of what the team did.
    | "killShare"
    | "inkShare",
    number | null
  >
  streaks: {
    current: number
    currentResult: "win" | "lose" | null
    bestWin: number
    recentWins: number
    recentLosses: number
  }
}

type WinsAndLosses = { battles: number; wins: number; losses: number }

/** Totals for six hours of the day, starting at `fromHour`. */
export type TimeOfDay = Totals & { fromHour: number }

/** The battles from the nth of a session on, up to the next part. */
export type SessionPart = WinsAndLosses & {
  fromBattle: number
  winRate: number | null
}

/** How someone does against a weapon. */
export type Matchup = Named & WinsAndLosses & { winRate: number }

export type Teammate = Splashtag &
  WinsAndLosses & {
    /** Their handle, if they're on Inklog with a public profile. */
    handle: string | null
    winRate: number | null
    lastPlayedAt: string
  }

/** A battle that someone else uploaded, from the side of who's looking. */
export type Mention = PublicBattle & {
  /** The same battle among their own, if they have it too. */
  ownId: string | null
}

export type MentionPage = {
  /** The names in the game that were looked for. */
  names: Splashtag[]
  total: number
  battles: Mention[]
  nextCursor: string | null
}

export type ListedPlayer = {
  handle: string
  displayName: string
  avatarUrl: string | null
  battles: number
  winRate: number | null
  mainWeapon: string | null
  isFollowing: boolean
  isMe: boolean
}

/** How the game names a player, on Inklog or not: "Kelp#1234". */
export type Splashtag = { name: string; number: string }

/** A player found by their name in the game. */
export type SeenPlayer = Splashtag & {
  /** The title on their Splashtag, such as "Fresh Squid". */
  title: string | null
  battles: number
  lastSeenAt: string
  /** Their handle, if they're on Inklog. */
  handle: string | null
}

/** What everyone's public battles say about one player. */
export type SeenProfile = Omit<SeenPlayer, "battles"> & {
  total: Totals
  weapons: Breakdown[]
  stages: Breakdown[]
  modes: Breakdown[]
  latest: Battle[]
  /** Someone on Inklog who says it's them, but hasn't uploaded a battle. */
  claimedBy: string | null
}

/** The one key a player has for uploaders. */
export type ApiKey = {
  /** Null when only a reset gives one that can be shown. */
  key: string | null
  createdAt: string
  lastUsedAt: string | null
}

export type NewBattle = {
  /** Splatoon 3 if it's left out. */
  game?: GameSlug
  /** Made up by the form, so that sending it twice saves one battle. */
  uuid: string
  // All four can only be left out when there's a replay code.
  result?: "win" | "lose" | "draw"
  rule?: string
  stage?: string
  weapon?: string
  playedAt?: string
  knockout?: boolean
  kill?: number
  assist?: number
  death?: number
  special?: number
  inked?: number
  mood?: number
  partySize?: number
  replayCode?: string
  privateNote?: string
}

// Accounts

export const logIn = (input: { email: string; password: string }) =>
  request("POST", "auth/sign-in", input)

/** Comes before signing up. The server remembers the answer for a while. */
export const checkAge = (birth: { year: number; month: number }) =>
  request<{ allowed: boolean }>("POST", "auth/age", birth)

export const signUp = (input: {
  displayName: string
  handle: string
  email: string
  password: string
}) => request("POST", "auth/sign-up", input)

export const logOut = () => request("POST", "auth/sign-out")

/** Logs in with Discord, or connects it to the account that's logged in. */
export async function continueWithDiscord({ link = false } = {}) {
  // Not a page of this app: the server sends the browser on to Discord.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(
    `/api/auth/discord/login${link ? "?link=true&redirectTo=/settings" : ""}`
  )
}

export async function requestPasswordReset(input: { email: string }) {
  void input
  throw new Error(
    "Inklog can’t send emails yet, so it can’t reset your password. If you connected Discord, log in with that."
  )
}

// Settings

export const updateProfile = (changes: {
  displayName?: string
  handle?: string
  bio?: string | null
  isPublic?: boolean
  splashtag?: Splashtag | null
}) => request<Profile>("PATCH", "v1/players/me", changes)

export const updateEmail = (input: { email: string; password?: string }) =>
  request("PUT", "v1/account/email", input)

export const updatePassword = (input: { current?: string; next: string }) =>
  request("PUT", "v1/account/password", input)

export const resetApiKey = () => request<ApiKey>("POST", "auth/api-key/reset")

export const deleteAccount = (input: { password?: string }) =>
  request("DELETE", "v1/account", input)

/** A browser that's logged in to the account. */
export type Login = {
  id: string
  isCurrent: boolean
  createdAt: string
  lastActiveAt: string
  userAgent: string | null
  /** The network it's in, such as "84.12.7.0/24". */
  network: string | null
}

export const endLogin = (id: string) =>
  request("DELETE", `v1/account/sessions/${id}`)

export const endOtherLogins = () => request("DELETE", "v1/account/sessions")

/** Something that happened to an account. */
export type LogEntry = {
  id: number
  at: string
  action: string
  network: string | null
  userAgent: string | null
  details: Record<string, string> | null
}

// Admins

export type AdminOverview = {
  players: number
  newPlayers: number
  activePlayers: number
  suspended: number
  battles: number
  newBattles: number
  imports: number
  failedImports: number
  openReports: number
  databaseBytes: number
}

/** What was added on one day, in UTC. */
export type AdminDay = { day: string; players: number; battles: number }

/** One account, with what the list of accounts leaves out. */
export type AdminAccountDetails = {
  account: AdminAccount
  bio: string | null
  /** How many browsers and apps are logged in. */
  browsers: number
  apps: number
  /** Null until they first look at their key. */
  key: { createdAt: string; lastUsedAt: string | null } | null
  activity: LogEntry[]
}

export type Report = {
  id: string
  reason: ReportReason
  page: string
  message: string
  name: string | null
  email: string | null
  /** Who sent it, if they were logged in. */
  handle: string | null
  createdAt: string
  closedAt: string | null
  outcome: string | null
}

export type AdminLogPage = {
  /** Without a handle if the account is gone. */
  entries: (LogEntry & { handle: string | null })[]
  nextBefore: number | null
}

/** An account as admins see it. */
export type AdminAccount = {
  id: string
  handle: string
  displayName: string
  avatarUrl: string | null
  email: string
  role: "player" | "admin"
  isPublic: boolean
  joinedAt: string
  suspendedAt: string | null
  hasPassword: boolean
  hasDiscord: boolean
  battles: number
  lastActiveAt: string | null
}

export type AccountPage = {
  total: number
  pageSize: number
  players: AdminAccount[]
}

export const setSuspended = (input: { id: string; suspended: boolean }) =>
  request(
    input.suspended ? "PUT" : "DELETE",
    `v1/admin/players/${input.id}/suspension`
  )

export const deletePlayer = ({ id }: { id: string }) =>
  request("DELETE", `v1/admin/players/${id}`)

export const logOutPlayer = ({ id }: { id: string }) =>
  request("DELETE", `v1/admin/players/${id}/sessions`)

/** Takes away the name they picked, their bio and their picture. */
export const resetProfile = ({ id }: { id: string }) =>
  request("DELETE", `v1/admin/players/${id}/profile`)

export const removeBattle = (id: string) =>
  request("DELETE", `v1/admin/battles/${id}`)

/** Takes away the note, link and tags, and keeps the battle. */
export const removeNote = (id: string) =>
  request("DELETE", `v1/admin/battles/${id}/note`)

export type HiddenPlayer = { name: string; number: string; createdAt: string }

/** Whether anyone can find a player by the name they have in the game. */
export const setHidden = (input: {
  name: string
  number: string
  hidden: boolean
}) =>
  request(input.hidden ? "PUT" : "DELETE", "v1/admin/hidden", {
    name: input.name,
    number: input.number,
  })

/** Closes a report with what was decided, or opens it again with null. */
export const settleReport = (id: string, outcome: string | null) =>
  outcome === null
    ? request("DELETE", `v1/admin/reports/${id}/outcome`)
    : request("PUT", `v1/admin/reports/${id}/outcome`, { outcome })

export const changeSite = (changes: Partial<SiteSettings>) =>
  request<SiteSettings>("PATCH", "v1/admin/site", changes)

/** Changes an announcement, or adds one when it has no id yet. */
export const saveAnnouncement = ({
  id,
  ...announcement
}: Omit<Announcement, "id" | "createdAt"> & { id?: string }) =>
  id
    ? request("PUT", `v1/admin/announcements/${id}`, announcement)
    : request("POST", "v1/admin/announcements", announcement)

export const removeAnnouncement = (id: string) =>
  request("DELETE", `v1/admin/announcements/${id}`)

// The site

export type SiteSettings = {
  /** Shown on top of every page. */
  notice: string | null
  signUpsPaused: boolean
  uploadsPaused: boolean
}

/** News from the admins, on the front page. */
export type Announcement = {
  id: string
  title: string
  message: string
  linkUrl: string | null
  createdAt: string
}

export type ReportReason =
  "illegal" | "rules" | "copyright" | "remove-me" | "other"

export const sendReport = (report: {
  reason: ReportReason
  page: string
  message: string
  name?: string
  email?: string
}) => request("POST", "v1/reports", report)

// Battles and players

export const logBattle = (battle: NewBattle) =>
  request<Battle>("POST", "v1/battles", battle)

/** What can be added to a battle later. Null takes it away again. */
export type BattleChanges = Partial<
  Pick<NewBattle, "result" | "rule" | "stage" | "weapon">
> & {
  replayCode: string | null
  partySize: number | null
  mood: number | null
  tags: string[] | null
  note: string | null
  privateNote: string | null
}

export const updateBattle = (id: string, changes: BattleChanges) =>
  request<FullBattle>("PATCH", `v1/battles/${id}`, changes)

export const setFollowing = (input: { handle: string; following: boolean }) =>
  request(
    input.following ? "PUT" : "DELETE",
    `v1/players/${input.handle}/follow`
  )

// Salmon Run

export type SalmonShift = {
  id: string
  stage: Named | null
  isPrivate: boolean
  isBigRun: boolean
  isEggstraWork: boolean
  /** Hazard level, in percent. */
  dangerRate: number | null
  /** Null when the player lost the connection. */
  clearWaves: number | null
  cleared: boolean
  king: Named | null
  kingDefeated: boolean | null
  goldenEggs: number | null
  goldenAssist: number | null
  powerEggs: number | null
  rescues: number | null
  /** How often the player had to be rescued. */
  rescued: number | null
  bossesDefeated: number | null
  title: Named | null
  titleExp: number | null
  teamGoldenEggs: number | null
  teamPowerEggs: number | null
  /** The golden eggs of each wave played, without the wave of the king. */
  eggs: { quota: number | null; delivered: number | null }[]
  note: string | null
  playedAt: string
}

export type ShiftWave = {
  tide: "low" | "normal" | "high" | null
  event: Named | null
  /** Null in the wave of the king. */
  quota: number | null
  delivered: number | null
  appearances: number | null
  dangerRate: number | null
  specials: (Named & { uses: number })[]
}

export type ShiftPlayer = {
  isMe: boolean
  /** Only whoever uploaded the shift gets the names of the others. */
  name: string | null
  number: string | null
  special: Named | null
  /** One for each wave. Null for a random one. */
  weapons: (Named | null)[]
  goldenEggs: number | null
  goldenAssist: number | null
  powerEggs: number | null
  rescues: number | null
  rescued: number | null
  bossesDefeated: number | null
  disconnected: boolean
}

export type FullShift = SalmonShift & {
  player: { handle: string; displayName: string; avatarUrl: string | null }
  endedAt: string | null
  waves: ShiftWave[]
  players: ShiftPlayer[]
  bosses: (Named & {
    appearances: number
    defeated: number
    defeatedByPlayer: number
  })[]
  failReason: string | null
  titleBefore: Named | null
  titleExpBefore: number | null
  scales: Record<"gold" | "silver" | "bronze", number | null>
  jobPoints: number | null
  /** Only for whoever uploaded it. */
  privateNote?: string | null
}

export type ShiftPage = {
  /** Of every shift that matches, not only the ones on this page. */
  totals: { total: number; cleared: number; goldenEggs: number | null }
  stages: Named[]
  shifts: SalmonShift[]
  nextCursor: string | null
}
