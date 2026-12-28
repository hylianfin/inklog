import { Injectable, NotFoundException } from '@nestjs/common';
import { SessionService, TokenService } from '@nestjs/authentication';
import { AuthorizationService } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNotNull,
  lt,
  or,
  sql,
} from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../database/database.js';
import {
  apiKeys,
  auditLog,
  battles,
  identities,
  imports,
  sessions,
  tokenFamilies,
  users,
  type AuditAction,
} from '../database/schema.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import { AdminPolicy } from './admin.policy.js';

const PAGE_SIZE = 50;
/** What may point to someone trying to get into an account, or to an admin. */
const notable: AuditAction[] = [
  'sign-in-failed',
  'sign-in-blocked',
  'token-reused',
  'player-suspended',
  'player-restored',
  'player-deleted',
  'account-deleted',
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
];

@Injectable()
export class AdminService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly users: UsersRepository,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly tokens: TokenService,
  ) {}

  /** The whole site in numbers. `new` and `active` cover the last 7 days. */
  async overview() {
    const { rows } = await this.db.execute<{
      players: number;
      newPlayers: number;
      activePlayers: number;
      suspended: number;
      battles: number;
      newBattles: number;
      imports: number;
      failedImports: number;
      openReports: number;
      databaseBytes: number;
    }>(sql`
      with week as (select now() - interval '7 days' as start)
      select
        (select count(*) from inklog.users)::int as "players",
        (select count(*) from inklog.users where created_at >= week.start)::int as "newPlayers",
        (select count(distinct user_id) from inklog.sessions
          where last_active_at >= week.start)::int as "activePlayers",
        (select count(*) from inklog.users where suspended_at is not null)::int as "suspended",
        (select count(*) from inklog.battles)::int as "battles",
        (select count(*) from inklog.battles where created_at >= week.start)::int as "newBattles",
        (select count(*) from inklog.imports where created_at >= week.start)::int as "imports",
        (select count(*) from inklog.imports
          where created_at >= week.start and status = 'failed')::int as "failedImports",
        (select count(*) from inklog.reports where closed_at is null)::int as "openReports",
        pg_database_size(current_database())::float8 as "databaseBytes"
      from week
    `);
    return rows[0];
  }

  /** New players and battles on each of the last 30 days, in UTC. */
  async daily() {
    const { rows } = await this.db.execute<{
      day: string;
      players: number;
      battles: number;
    }>(sql`
      with days as (
        select today - n as day
        from (select (now() at time zone 'UTC')::date as today) now,
          generate_series(0, 29) n
      ),
      new_players as (
        select (created_at at time zone 'UTC')::date as day, count(*)::int as n
        from inklog.users where created_at > now() - interval '31 days' group by 1
      ),
      new_battles as (
        select (created_at at time zone 'UTC')::date as day, count(*)::int as n
        from inklog.battles where created_at > now() - interval '31 days' group by 1
      )
      select to_char(days.day, 'YYYY-MM-DD') as "day",
        coalesce(new_players.n, 0) as "players",
        coalesce(new_battles.n, 0) as "battles"
      from days
      left join new_players using (day)
      left join new_battles using (day)
      order by days.day
    `);
    return rows;
  }

  /** Every account, private ones too, the newest first. */
  async players(search: string, page: number) {
    const typed = `%${search.replace(/^@/, '').replace(/[\\%_]/g, '\\$&')}%`;
    const where = search
      ? or(
          ilike(users.handle, typed),
          ilike(users.displayName, typed),
          ilike(users.email, typed),
        )
      : undefined;
    const [total, players] = await Promise.all([
      this.db.$count(users, where),
      this.accounts()
        .where(where)
        .orderBy(desc(users.createdAt), users.id)
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE),
    ]);
    return { total, pageSize: PAGE_SIZE, players };
  }

  /** Everything about one account, for when something seems wrong with it. */
  async player(handle: string) {
    const [account] = await this.accounts().where(
      eq(users.handle, handle.toLowerCase()),
    );
    if (!account) {
      throw new NotFoundException('No such player');
    }
    const { id } = account;
    const now = new Date();
    const [player, browsers, apps, [key], activity] = await Promise.all([
      this.users.findById(id),
      this.db.$count(
        sessions,
        and(eq(sessions.userId, id), gt(sessions.expiresAt, now)),
      ),
      this.db.$count(
        tokenFamilies,
        and(
          eq(tokenFamilies.userId, id),
          eq(tokenFamilies.revoked, false),
          gt(tokenFamilies.expiresAt, now),
        ),
      ),
      this.db
        .select({
          createdAt: apiKeys.createdAt,
          lastUsedAt: apiKeys.lastUsedAt,
        })
        .from(apiKeys)
        .where(eq(apiKeys.userId, id)),
      this.audit.list(id),
    ]);
    return {
      account,
      bio: player?.bio ?? null,
      browsers,
      apps,
      key: key ?? null,
      activity,
    };
  }

  imports(onlyFailed: boolean) {
    return this.db
      .select({
        id: imports.id,
        handle: users.handle,
        source: imports.source,
        status: imports.status,
        imported: imports.imported,
        skipped: imports.skipped,
        invalid: imports.invalid,
        error: imports.error,
        createdAt: imports.createdAt,
      })
      .from(imports)
      .innerJoin(users, eq(users.id, imports.userId))
      .where(onlyFailed ? eq(imports.status, 'failed') : undefined)
      .orderBy(desc(imports.createdAt))
      .limit(PAGE_SIZE);
  }

  /** The audit log of everyone, the latest first. */
  async log(onlyNotable: boolean, before?: number) {
    const rows = await this.db
      .select({
        id: auditLog.id,
        at: auditLog.at,
        action: auditLog.action,
        handle: users.handle,
        network: auditLog.network,
        userAgent: auditLog.userAgent,
        details: auditLog.details,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.userId))
      .where(
        and(
          onlyNotable ? inArray(auditLog.action, notable) : undefined,
          before ? lt(auditLog.id, before) : undefined,
        ),
      )
      .orderBy(desc(auditLog.id))
      .limit(PAGE_SIZE + 1);
    const entries = rows.slice(0, PAGE_SIZE);
    return {
      entries,
      nextBefore: rows.length > PAGE_SIZE ? entries.at(-1)!.id : null,
    };
  }

  /**
   * Keeps someone out, and hides them: private is the one state that every
   * public list already leaves out.
   */
  async suspend(admin: User, id: string): Promise<void> {
    const { handle } = await this.manage(admin, id);
    await this.db
      .update(users)
      .set({ suspendedAt: new Date(), isPublic: false })
      .where(eq(users.id, id));
    // Or their old logins would work again once they're let back in.
    await this.endLogins(id);
    await this.audit.record('player-suspended', admin.id, { player: handle });
  }

  /** Lets them in again. Their profile stays private until they open it. */
  async restore(admin: User, id: string): Promise<void> {
    const { handle } = await this.manage(admin, id);
    await this.db
      .update(users)
      .set({ suspendedAt: null })
      .where(eq(users.id, id));
    await this.audit.record('player-restored', admin.id, { player: handle });
  }

  async signOut(admin: User, id: string): Promise<void> {
    const { handle } = await this.manage(admin, id);
    await this.endLogins(id);
    await this.audit.record('player-signed-out', admin.id, { player: handle });
  }

  async resetProfile(admin: User, id: string): Promise<void> {
    const { handle } = await this.manage(admin, id);
    await this.db
      .update(users)
      .set({ displayName: handle, bio: null, avatarUrl: null })
      .where(eq(users.id, id));
    await this.audit.record('profile-reset', admin.id, { player: handle });
  }

  async remove(admin: User, id: string): Promise<void> {
    const { handle } = await this.manage(admin, id);
    await this.users.remove(id);
    await this.audit.record('player-deleted', admin.id, { player: handle });
  }

  private accounts() {
    return this.db
      .select({
        id: users.id,
        handle: users.handle,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        email: users.email,
        role: users.role,
        isPublic: users.isPublic,
        joinedAt: users.createdAt,
        suspendedAt: users.suspendedAt,
        hasPassword: isNotNull(users.passwordHash).mapWith(Boolean),
        hasDiscord: sql<boolean>`exists (
          select 1 from ${identities} where ${identities.userId} = ${users.id}
        )`,
        battles: sql<number>`(
          select count(*)::int from ${battles} where ${battles.userId} = ${users.id}
        )`,
        lastActiveAt: sql<string | null>`(
          select to_char(max(${sessions.lastActiveAt}) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
          from ${sessions} where ${sessions.userId} = ${users.id}
        )`,
      })
      .from(users);
  }

  private async endLogins(id: string): Promise<void> {
    await this.sessions.revokeAll(id);
    await this.tokens.revokeAll(id);
  }

  /** The player, if this admin may do something about them. */
  private async manage(admin: User, id: string): Promise<User> {
    const player = await this.users.findById(id);
    if (!player) {
      throw new NotFoundException('No such player');
    }
    await this.authorization.authorize(AdminPolicy, 'manage', admin, player);
    return player;
  }
}
