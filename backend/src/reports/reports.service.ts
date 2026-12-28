import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq, isNotNull, isNull, lt } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { reports, users, type ReportReason } from '../database/schema.js';

const YEAR = 365 * 24 * 60 * 60 * 1000;
/** The most reports that are shown at once. */
const LISTED = 100;

export interface NewReport {
  reason: ReportReason;
  page: string;
  message: string;
  name?: string;
  email?: string;
}

@Injectable()
export class ReportsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(report: NewReport, userId: string | null): Promise<void> {
    await this.db.insert(reports).values({ ...report, userId });
    // The privacy policy says so.
    await this.db
      .delete(reports)
      .where(lt(reports.closedAt, new Date(Date.now() - YEAR)));
  }

  list(open: boolean) {
    return this.all()
      .where(open ? isNull(reports.closedAt) : isNotNull(reports.closedAt))
      .orderBy(desc(open ? reports.createdAt : reports.closedAt), reports.id)
      .limit(LISTED);
  }

  async find(id: string) {
    const [report] = await this.all().where(eq(reports.id, id));
    return report ?? this.missing();
  }

  /** Closes a report with what was decided, or opens it again with null. */
  async settle(id: string, outcome: string | null): Promise<void> {
    const changed = await this.db
      .update(reports)
      .set({ outcome, closedAt: outcome === null ? null : new Date() })
      .where(eq(reports.id, id))
      .returning({ id: reports.id });
    if (changed.length === 0) {
      this.missing();
    }
  }

  private all() {
    return this.db
      .select({
        id: reports.id,
        reason: reports.reason,
        page: reports.page,
        message: reports.message,
        name: reports.name,
        email: reports.email,
        handle: users.handle,
        createdAt: reports.createdAt,
        closedAt: reports.closedAt,
        outcome: reports.outcome,
      })
      .from(reports)
      .leftJoin(users, eq(users.id, reports.userId));
  }

  private missing(): never {
    throw new NotFoundException('No such report');
  }
}
