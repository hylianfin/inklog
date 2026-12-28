import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { CURRENT_GAME, games } from '../catalog/catalog.js';

/**
 * InkLog's tables live in their own schema. Supabase publishes the `public`
 * schema through its web API, where a table without row-level security can be
 * read by anyone who has the project's public key. This schema isn't published.
 */
export const inklog = pgSchema('inklog');

const at = (name: string) =>
  timestamp(name, { withTimezone: true, mode: 'date' });

// Accounts

export const users = inklog.table(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The name in a player's URL. Always lowercase. */
    handle: text('handle').notNull().unique(),
    displayName: text('display_name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    /** Null for people who only sign in with Discord. */
    passwordHash: text('password_hash'),
    avatarUrl: text('avatar_url'),
    bio: text('bio'),
    isPublic: boolean('is_public').notNull().default(true),
    /**
     * The Splashtag they say is theirs, which links them in battles that others
     * uploaded. Whoever uploaded a battle under it as their own comes first.
     */
    splashtagName: text('splashtag_name'),
    splashtagNumber: text('splashtag_number'),
    /** Admins are made with `npm run admin:add`, never through the API. */
    role: text('role', { enum: ['player', 'admin'] })
      .notNull()
      .default('player'),
    /** Set while an admin keeps them out. */
    suspendedAt: at('suspended_at'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_splashtag_idx').on(
      table.splashtagName,
      table.splashtagNumber,
    ),
  ],
);

const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const identities = inklog.table(
  'identities',
  {
    provider: text('provider').notNull(),
    subject: text('subject').notNull(),
    userId: userId(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.subject] }),
    index('identities_user_id_idx').on(table.userId),
  ],
);

/** Keyed by the SHA-256 of the cookie, so a leaked table can't be replayed. */
export const sessions = inklog.table(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: userId(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    lastActiveAt: at('last_active_at').notNull(),
    mfa: text('mfa', { enum: ['pending', 'verified'] }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

/** Discord sign-ins in progress. */
export const oidcLogins = inklog.table(
  'oidc_logins',
  {
    state: text('state').primaryKey(),
    provider: text('provider').notNull(),
    codeVerifier: text('code_verifier').notNull(),
    nonce: text('nonce'),
    redirectTo: text('redirect_to'),
    linkUserId: text('link_user_id'),
    linkSessionId: text('link_session_id'),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [index('oidc_logins_expires_at_idx').on(table.expiresAt)],
);

/** Keys for battle uploaders. Only the SHA-256 is kept. */
/** The one key every player has for uploaders. */
export const apiKeys = inklog.table(
  'api_keys',
  {
    /** The key is made from this and API_KEY_SECRET. A reset changes it. */
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    hash: text('hash').notNull().unique(),
    createdAt: at('created_at').notNull().defaultNow(),
    lastUsedAt: at('last_used_at'),
  },
  (table) => [uniqueIndex('api_keys_user_id_idx').on(table.userId)],
);

/** One login of one app. Revoking it ends every token that came from it. */
export const tokenFamilies = inklog.table(
  'token_families',
  {
    id: text('id').primaryKey(),
    userId: userId(),
    expiresAt: at('expires_at').notNull(),
    revoked: boolean('revoked').notNull().default(false),
  },
  (table) => [
    index('token_families_user_id_idx').on(table.userId),
    index('token_families_expires_at_idx').on(table.expiresAt),
  ],
);

/** What apps get a new access token with. Only the SHA-256 is kept. */
export const refreshTokens = inklog.table(
  'refresh_tokens',
  {
    id: text('id').primaryKey(),
    familyId: text('family_id')
      .notNull()
      .references(() => tokenFamilies.id, { onDelete: 'cascade' }),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    usedAt: at('used_at'),
    claims: jsonb('claims').$type<Record<string, unknown>>(),
  },
  (table) => [index('refresh_tokens_family_id_idx').on(table.familyId)],
);

export const auditActions = [
  'sign-up',
  'sign-in',
  'sign-in-failed',
  'sign-in-blocked',
  'sign-out',
  'session-ended',
  'sessions-ended',
  'token-reused',
  'password-changed',
  'email-changed',
  'discord-connected',
  'key-reset',
  // From when players had several keys.
  'key-created',
  'key-removed',
  'profile-public',
  'profile-private',
  'import-started',
  'account-deleted',
  // What admins do is logged as theirs, with the player in the details.
  'player-suspended',
  'player-restored',
  'player-deleted',
  'player-signed-out',
  'profile-reset',
  'battle-removed',
  'note-removed',
  'name-hidden',
  'name-shown',
  'report-closed',
  'report-reopened',
  'site-changed',
  'announcement-added',
  'announcement-changed',
  'announcement-removed',
] as const;
export type AuditAction = (typeof auditActions)[number];

/**
 * What happened to accounts, for 90 days. It goes with the account, except for
 * the note that one was deleted, which doesn't say whose it was.
 */
export const auditLog = inklog.table(
  'audit_log',
  {
    id: bigint('id', { mode: 'number' })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    at: at('at').notNull().defaultNow(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    action: text('action', { enum: auditActions }).notNull(),
    /** The network it came from, not the exact address. */
    network: text('network'),
    userAgent: text('user_agent'),
    details: jsonb('details').$type<Record<string, string>>(),
  },
  (table) => [
    index('audit_log_user_id_at_idx').on(table.userId, table.at.desc()),
    index('audit_log_at_idx').on(table.at),
  ],
);

// Battles

export const battleSources = [
  'upload',
  'manual',
  'statink_file',
  'statink_api',
] as const;
export type BattleSource = (typeof battleSources)[number];

export const battleResults = ['win', 'lose', 'draw', 'exempted_lose'] as const;
export type BattleResult = (typeof battleResults)[number];

/** What a battle page shows but no statistic filters or groups by. */
export interface BattleDetails {
  ourTeamInked?: number;
  theirTeamInked?: number;
  thirdTeamInked?: number;
  ourTeamPercent?: number;
  theirTeamPercent?: number;
  thirdTeamPercent?: number;
  ourTeamCount?: number;
  theirTeamCount?: number;
  ourTeamColor?: string;
  theirTeamColor?: string;
  thirdTeamColor?: string;
  ourTeamRole?: string;
  theirTeamRole?: string;
  thirdTeamRole?: string;
  ourTeamTheme?: string;
  theirTeamTheme?: string;
  thirdTeamTheme?: string;
  levelBefore?: number;
  levelAfter?: number;
  rankBefore?: string;
  rankBeforeSPlus?: number;
  rankBeforeExp?: number;
  rankAfterSPlus?: number;
  rankAfterExp?: number;
  rankExpChange?: number;
  rankUpBattle?: boolean;
  challengeWin?: number;
  challengeLose?: number;
  bankaraPowerBefore?: number;
  bankaraPowerAfter?: number;
  seriesWeaponPowerBefore?: number;
  seriesWeaponPowerAfter?: number;
  festPower?: number;
  festDragon?: string;
  conchClash?: string;
  cloutBefore?: number;
  cloutAfter?: number;
  cloutChange?: number;
  event?: string;
  /** The name of the Challenge, in English. */
  eventName?: string;
  eventPower?: number;
  cashBefore?: number;
  cashAfter?: number;
  // Only in Splatoon 2.
  leaguePower?: number;
  /** The game's estimate of how strong everyone in a Ranked Battle was. */
  rankedPower?: number;
  /** The battle's number in SplatNet 2, which uploaders skip known ones by. */
  splatnetNumber?: number;
  /** The battle's number on stat.ink, which imports carry on from. */
  statinkId?: number;
}

export const battles = inklog.table(
  'battles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    /**
     * Uploaders derive it from the game's own battle id, so it's the same for
     * everyone who was in the battle.
     */
    clientUuid: uuid('client_uuid'),
    game: text('game', { enum: games }).notNull().default(CURRENT_GAME),
    source: text('source', { enum: battleSources }).notNull(),
    lobby: text('lobby'),
    rule: text('rule'),
    stage: text('stage'),
    weapon: text('weapon'),
    result: text('result', { enum: battleResults }),
    knockout: boolean('knockout'),
    rankInTeam: smallint('rank_in_team'),
    kill: smallint('kill'),
    assist: smallint('assist'),
    killOrAssist: smallint('kill_or_assist'),
    death: smallint('death'),
    special: smallint('special'),
    signal: smallint('signal'),
    inked: integer('inked'),
    medals: text('medals').array(),
    rankAfter: text('rank_after'),
    xPowerBefore: real('x_power_before'),
    xPowerAfter: real('x_power_after'),
    details: jsonb('details').$type<BattleDetails>().notNull().default({}),
    note: text('note'),
    privateNote: text('private_note'),
    linkUrl: text('link_url'),
    agent: text('agent'),
    agentVersion: text('agent_version'),
    // What InkLog records on top of stat.ink's format.
    /** How the player felt: 1 (tilted) to 5 (great). */
    mood: smallint('mood'),
    tags: text('tags').array(),
    replayCode: text('replay_code'),
    /** Friends queued together, the player included. */
    partySize: smallint('party_size'),
    playedAt: at('played_at').notNull(),
    endedAt: at('ended_at'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('battles_user_id_client_uuid_idx').on(
      table.userId,
      table.clientUuid,
    ),
    index('battles_user_id_played_at_idx').on(
      table.userId,
      table.playedAt.desc(),
      table.id.desc(),
    ),
    index('battles_played_at_idx').on(table.playedAt),
  ],
);
export type Battle = typeof battles.$inferSelect;
export type NewBattle = typeof battles.$inferInsert;

export interface Gear {
  /** In English. Only Inklog's own uploader sends it. */
  name?: string;
  primary?: string;
  /** Null for a slot that is locked or empty. */
  secondary: (string | null)[];
}

export const battlePlayers = inklog.table(
  'battle_players',
  {
    id: bigint('id', { mode: 'number' })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    battleId: uuid('battle_id')
      .notNull()
      .references(() => battles.id, { onDelete: 'cascade' }),
    team: text('team', { enum: ['our', 'their', 'third'] }).notNull(),
    isMe: boolean('is_me').notNull().default(false),
    rankInTeam: smallint('rank_in_team'),
    name: text('name'),
    number: text('number'),
    splashtagTitle: text('splashtag_title'),
    weapon: text('weapon'),
    kill: smallint('kill'),
    assist: smallint('assist'),
    killOrAssist: smallint('kill_or_assist'),
    death: smallint('death'),
    special: smallint('special'),
    signal: smallint('signal'),
    inked: integer('inked'),
    disconnected: boolean('disconnected').notNull().default(false),
    crown: text('crown'),
    species: text('species'),
    gears:
      jsonb('gears').$type<
        Partial<Record<'headgear' | 'clothing' | 'shoes', Gear>>
      >(),
  },
  (table) => [
    index('battle_players_battle_id_idx').on(table.battleId),
    /** Finds a player by their Splashtag: their name in the game and its number. */
    index('battle_players_splashtag_idx').on(
      sql`lower(${table.name}) text_pattern_ops`,
      table.number,
    ),
  ],
);
export type BattlePlayer = typeof battlePlayers.$inferSelect;
export type NewBattlePlayer = typeof battlePlayers.$inferInsert;

export const imports = inklog.table(
  'imports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    source: text('source', { enum: ['file', 'api'] }).notNull(),
    /** Only for the API: a file says it in each battle. */
    game: text('game', { enum: games }),
    status: text('status', { enum: ['queued', 'running', 'done', 'failed'] })
      .notNull()
      .default('queued'),
    imported: integer('imported').notNull().default(0),
    /** Battles that were already in InkLog. */
    skipped: integer('skipped').notNull().default(0),
    /** Lines that weren't a battle InkLog could read. */
    invalid: integer('invalid').notNull().default(0),
    error: text('error'),
    createdAt: at('created_at').notNull().defaultNow(),
    /** Moves while the import is alive, so one cut off by a restart shows. */
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('imports_user_id_idx').on(table.userId, table.createdAt.desc()),
    uniqueIndex('imports_one_active_per_user_idx')
      .on(table.userId)
      .where(sql`${table.status} in ('queued', 'running')`),
  ],
);
export type Import = typeof imports.$inferSelect;

// Friends and teams

export const follows = inklog.table(
  'follows',
  {
    followerId: uuid('follower_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    followeeId: uuid('followee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.followerId, table.followeeId] }),
    index('follows_followee_id_idx').on(table.followeeId),
  ],
);

export const teams = inklog.table('teams', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  inviteCode: text('invite_code').notNull().unique(),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const teamMembers = inklog.table(
  'team_members',
  {
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    userId: userId(),
    role: text('role', { enum: ['owner', 'member'] }).notNull(),
    joinedAt: at('joined_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.teamId, table.userId] }),
    index('team_members_user_id_idx').on(table.userId),
  ],
);

// Running the site

export const reportReasons = [
  'illegal',
  'rules',
  'copyright',
  'remove-me',
  'other',
] as const;
export type ReportReason = (typeof reportReasons)[number];

/** What visitors told the admins about, deleted a year after it was closed. */
export const reports = inklog.table(
  'reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reason: text('reason', { enum: reportReasons }).notNull(),
    /** The address of the page, as they typed it. */
    page: text('page').notNull(),
    message: text('message').notNull(),
    name: text('name'),
    email: text('email'),
    /** Who sent it, if they were logged in. */
    userId: uuid('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: at('created_at').notNull().defaultNow(),
    closedAt: at('closed_at'),
    /** What the admins decided, and why. */
    outcome: text('outcome'),
  },
  (table) => [index('reports_created_at_idx').on(table.createdAt.desc())],
);

/**
 * Players by the name they have in the game who asked not to be found. They
 * stay in the battles, where only whoever uploaded one sees their name.
 */
export const hiddenPlayers = inklog.table(
  'hidden_players',
  {
    name: text('name').notNull(),
    number: text('number').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.name, table.number] })],
);

/** One row, or none while nothing was ever changed. */
export const siteSettings = inklog.table('site_settings', {
  id: smallint('id').primaryKey().default(1),
  /** Shown on top of every page. */
  notice: text('notice'),
  signUpsPaused: boolean('sign_ups_paused').notNull().default(false),
  uploadsPaused: boolean('uploads_paused').notNull().default(false),
});

/** News from the admins. The front page shows the newest ones. */
export const announcements = inklog.table('announcements', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  linkUrl: text('link_url'),
  createdAt: at('created_at').notNull().defaultNow(),
});

// Salmon Run

/** What nothing filters or adds up, kept the way the uploader sent it. */
export interface ShiftDetails {
  failReason?: string;
  kingSmell?: number;
  titleBefore?: string;
  titleExpBefore?: number;
  goldScales?: number;
  silverScales?: number;
  bronzeScales?: number;
  jobPoints?: number;
  jobScore?: number;
  jobRate?: number;
  jobBonus?: number;
  /** The one with the king comes last, without a quota. */
  waves: ShiftWave[];
  players: ShiftPlayer[];
  bosses?: Record<string, ShiftBoss | null>;
}
export interface ShiftWave {
  tide?: 'low' | 'normal' | 'high';
  event?: string;
  golden_quota?: number;
  golden_delivered?: number;
  golden_appearances?: number;
  danger_rate?: number;
  /** How often each special was used. */
  special_uses?: Record<string, number>;
}
export interface ShiftPlayer {
  me: boolean;
  name?: string;
  number?: string;
  special?: string;
  /** One for each wave. Null for a random one. */
  weapons?: (string | null)[];
  golden_eggs?: number;
  golden_assist?: number;
  power_eggs?: number;
  rescue?: number;
  rescued?: number;
  defeat_boss?: number;
  disconnected: boolean;
}
export interface ShiftBoss {
  appearances: number;
  defeated: number;
  defeated_by_me: number;
}

export const salmonShifts = inklog.table(
  'salmon_shifts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    /** Uploaders derive it from the game's own id for the shift. */
    clientUuid: uuid('client_uuid'),
    isPrivate: boolean('is_private').notNull(),
    isBigRun: boolean('is_big_run').notNull(),
    isEggstraWork: boolean('is_eggstra_work').notNull(),
    stage: text('stage'),
    /** Hazard level, in percent. */
    dangerRate: real('danger_rate'),
    clearWaves: smallint('clear_waves'),
    /** Whether every wave was cleared. The king afterwards doesn't count. */
    cleared: boolean('cleared').notNull(),
    king: text('king'),
    kingDefeated: boolean('king_defeated'),
    titleAfter: text('title_after'),
    titleExpAfter: smallint('title_exp_after'),
    // The player's own numbers.
    goldenEggs: integer('golden_eggs'),
    goldenAssist: integer('golden_assist'),
    powerEggs: integer('power_eggs'),
    rescues: integer('rescues'),
    rescued: integer('rescued'),
    bossesDefeated: integer('bosses_defeated'),
    teamGoldenEggs: integer('team_golden_eggs'),
    teamPowerEggs: integer('team_power_eggs'),
    details: jsonb('details').$type<ShiftDetails>().notNull(),
    note: text('note'),
    privateNote: text('private_note'),
    linkUrl: text('link_url'),
    agent: text('agent'),
    agentVersion: text('agent_version'),
    playedAt: at('played_at').notNull(),
    endedAt: at('ended_at'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('salmon_shifts_user_id_client_uuid_idx').on(
      table.userId,
      table.clientUuid,
    ),
    index('salmon_shifts_user_id_played_at_idx').on(
      table.userId,
      table.playedAt.desc(),
      table.id.desc(),
    ),
  ],
);
export type SalmonShift = typeof salmonShifts.$inferSelect;
export type NewSalmonShift = typeof salmonShifts.$inferInsert;
