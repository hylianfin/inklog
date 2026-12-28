import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { announcements } from '../database/schema.js';

/** How many the front page shows. */
const ON_FRONT_PAGE = 3;
/** The most that admins see at once. */
const LISTED = 100;

export interface NewAnnouncement {
  title: string;
  message: string;
  linkUrl: string | null;
}

@Injectable()
export class AnnouncementsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  latest() {
    return this.newest(ON_FRONT_PAGE);
  }

  list() {
    return this.newest(LISTED);
  }

  async create(announcement: NewAnnouncement) {
    const [created] = await this.db
      .insert(announcements)
      .values(announcement)
      .returning();
    return created;
  }

  /** Keeps the date, so that fixing a typo doesn't make it news again. */
  async change(id: string, announcement: NewAnnouncement) {
    const [changed] = await this.db
      .update(announcements)
      .set(announcement)
      .where(eq(announcements.id, id))
      .returning();
    return changed ?? this.missing();
  }

  async remove(id: string) {
    const [removed] = await this.db
      .delete(announcements)
      .where(eq(announcements.id, id))
      .returning();
    return removed ?? this.missing();
  }

  private newest(limit: number) {
    return this.db
      .select()
      .from(announcements)
      .orderBy(desc(announcements.createdAt), announcements.id)
      .limit(limit);
  }

  private missing(): never {
    throw new NotFoundException('No such announcement');
  }
}
