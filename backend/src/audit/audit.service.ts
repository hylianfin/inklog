import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq, lt } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { auditLog, type AuditAction } from '../database/schema.js';
import { currentClient } from './client.js';

const DAY = 24 * 60 * 60 * 1000;
/** The privacy policy names it too. */
const KEPT = 90 * DAY;

/**
 * Remembers what happened to accounts: logins, failed ones, and changes to how
 * someone gets in. Never pass it a password, a key or a token.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  private cleanedAt = 0;

  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Never rejects: a log that can't be written shouldn't lock anyone out. */
  async record(
    action: AuditAction,
    userId: string | null,
    details?: Record<string, string>,
  ): Promise<void> {
    try {
      await this.db
        .insert(auditLog)
        .values({ action, userId, details, ...currentClient() });
      await this.clean();
    } catch (error) {
      this.logger.error(`Could not record ${action}`, error);
    }
  }

  /** The latest things that happened to an account, for its owner. */
  list(userId: string) {
    return this.db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        at: auditLog.at,
        network: auditLog.network,
        userAgent: auditLog.userAgent,
        details: auditLog.details,
      })
      .from(auditLog)
      .where(eq(auditLog.userId, userId))
      .orderBy(desc(auditLog.at), desc(auditLog.id))
      .limit(50);
  }

  /** Forgets what is too old, once a day. */
  private async clean() {
    const now = Date.now();
    if (now - this.cleanedAt < DAY) {
      return;
    }
    this.cleanedAt = now;
    await this.db.delete(auditLog).where(lt(auditLog.at, new Date(now - KEPT)));
  }
}
