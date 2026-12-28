import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type OidcStateStore,
  type OidcTransaction,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, lt, lte } from 'drizzle-orm';
import { currentClient } from '../audit/client.js';
import type { Database } from '../database/database.js';
import { oidcLogins, sessions } from '../database/schema.js';

/**
 * Keeps sessions and Discord sign-ins in progress in Postgres. Whatever decides
 * that something works only once is a single statement, so it holds with any
 * number of servers.
 */
@Injectable()
export class DrizzleAuthenticationStore
  implements SessionStore, OidcStateStore
{
  /** Anyone can start a sign-in, so the ones kept are limited. */
  private readonly maxPending = 100_000;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this, oidcStates: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.id, id));
    return row && withoutNulls(row);
  }

  async createSession(record: SessionRecord): Promise<void> {
    // The browser it's for, so that its owner can tell their logins apart.
    const metadata = { ...record.metadata, ...currentClient() };
    await this.db.insert(sessions).values({ ...record, metadata });
    await this.db
      .delete(sessions)
      .where(lte(sessions.expiresAt, record.createdAt));
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.db
      .update(sessions)
      .set({ lastActiveAt })
      .where(and(eq(sessions.id, id), lt(sessions.lastActiveAt, lastActiveAt)));
  }

  async deleteSession(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(sessions)
      .where(eq(sessions.id, id))
      .returning({ id: sessions.id });
    return deleted.length > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, userId));
    return rows.map(withoutNulls);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.userId, userId));
  }

  async saveOidcState({ link, ...login }: OidcTransaction): Promise<void> {
    await this.db.insert(oidcLogins).values({
      ...login,
      linkUserId: link?.userId,
      linkSessionId: link?.sessionId,
    });
    await this.db
      .delete(oidcLogins)
      .where(lte(oidcLogins.expiresAt, login.createdAt));
    const [cutoff] = await this.db
      .select({ expiresAt: oidcLogins.expiresAt })
      .from(oidcLogins)
      .orderBy(desc(oidcLogins.expiresAt))
      .limit(1)
      .offset(this.maxPending);
    if (cutoff) {
      await this.db
        .delete(oidcLogins)
        .where(lte(oidcLogins.expiresAt, cutoff.expiresAt));
    }
  }

  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const [row] = await this.db
      .delete(oidcLogins)
      .where(eq(oidcLogins.state, state))
      .returning();
    if (!row) {
      return undefined;
    }
    const { linkUserId, linkSessionId, ...login } = withoutNulls(row);
    return linkUserId && linkSessionId
      ? { ...login, link: { userId: linkUserId, sessionId: linkSessionId } }
      : login;
  }
}

/** A row without its NULL columns: the package leaves optional fields out. */
type WithoutNulls<T> = {
  [K in keyof T as null extends T[K] ? never : K]: T[K];
} & {
  [K in keyof T as null extends T[K] ? K : never]?: Exclude<T[K], null>;
};

function withoutNulls<T extends object>(row: T): WithoutNulls<T> {
  return Object.fromEntries(
    Object.entries(row).filter(([, value]) => value !== null),
  ) as WithoutNulls<T>;
}
