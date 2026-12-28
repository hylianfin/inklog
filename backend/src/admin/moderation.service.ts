import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, ilike, isNotNull, or, sql } from 'drizzle-orm';
import {
  AnnouncementsService,
  type NewAnnouncement,
} from '../announcements/announcements.service.js';
import { AuditService } from '../audit/audit.service.js';
import { BattlesService } from '../battles/battles.service.js';
import type { Database } from '../database/database.js';
import { battles, hiddenPlayers, users } from '../database/schema.js';
import { ReportsService } from '../reports/reports.service.js';
import type { SiteSettings } from '../site/site.service.js';
import { SiteService } from '../site/site.service.js';
import type { Splashtag } from '../splashtags/splashtags.service.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import { AdminPolicy } from './admin.policy.js';

/** What admins do about things on the site, rather than about accounts. */
@Injectable()
export class ModerationService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly users: UsersRepository,
    private readonly battles: BattlesService,
    private readonly reports: ReportsService,
    private readonly site: SiteService,
    private readonly announcements: AnnouncementsService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Public battles, as any visitor sees them. Admins don't get to see those of
   * private profiles either.
   */
  listBattles({
    player,
    written,
    cursor,
  }: {
    player: string;
    /** Only those where someone wrote something. */
    written: boolean;
    cursor?: string;
  }) {
    const typed = player.replace(/^@/, '').replace(/[\\%_]/g, '\\$&');
    return this.battles.list(
      'public',
      null,
      { limit: 30, cursor },
      and(
        typed ? ilike(users.handle, `%${typed}%`) : undefined,
        written
          ? or(
              isNotNull(battles.note),
              isNotNull(battles.linkUrl),
              sql`cardinality(${battles.tags}) > 0`,
            )
          : undefined,
      ),
    );
  }

  async removeBattle(admin: User, id: string): Promise<void> {
    const owner = await this.ownerOf(admin, id);
    await this.battles.remove(id, owner.id);
    await this.audit.record('battle-removed', admin.id, {
      player: owner.handle,
    });
  }

  /** Takes away what the player wrote with a battle, and keeps the battle. */
  async removeNote(admin: User, id: string): Promise<void> {
    const owner = await this.ownerOf(admin, id);
    await this.db
      .update(battles)
      .set({ note: null, linkUrl: null, tags: null })
      .where(eq(battles.id, id));
    await this.audit.record('note-removed', admin.id, { player: owner.handle });
  }

  hiddenNames() {
    return this.db
      .select()
      .from(hiddenPlayers)
      .orderBy(desc(hiddenPlayers.createdAt), hiddenPlayers.name);
  }

  async hideName(admin: User, { name, number }: Splashtag): Promise<void> {
    await this.db
      .insert(hiddenPlayers)
      .values({ name, number })
      .onConflictDoNothing();
    // Without the name, or the log would keep what they asked to have removed.
    await this.audit.record('name-hidden', admin.id);
  }

  async showName(admin: User, { name, number }: Splashtag): Promise<void> {
    const shown = await this.db
      .delete(hiddenPlayers)
      .where(
        and(eq(hiddenPlayers.name, name), eq(hiddenPlayers.number, number)),
      )
      .returning();
    if (shown.length === 0) {
      throw new NotFoundException('This player isn’t hidden');
    }
    await this.audit.record('name-shown', admin.id);
  }

  listReports(open: boolean) {
    return this.reports.list(open);
  }

  findReport(id: string) {
    return this.reports.find(id);
  }

  async settleReport(admin: User, id: string, outcome: string | null) {
    await this.reports.settle(id, outcome);
    await this.audit.record(
      outcome === null ? 'report-reopened' : 'report-closed',
      admin.id,
    );
  }

  async changeSite(admin: User, changes: Partial<SiteSettings>) {
    const settings = await this.site.change(changes);
    await this.audit.record('site-changed', admin.id, {
      signUps: settings.signUpsPaused ? 'paused' : 'open',
      uploads: settings.uploadsPaused ? 'paused' : 'open',
      notice: settings.notice ? 'yes' : 'no',
    });
    return settings;
  }

  listAnnouncements() {
    return this.announcements.list();
  }

  async announce(admin: User, announcement: NewAnnouncement) {
    const created = await this.announcements.create(announcement);
    await this.audit.record('announcement-added', admin.id, {
      title: created.title,
    });
    return created;
  }

  async changeAnnouncement(
    admin: User,
    id: string,
    announcement: NewAnnouncement,
  ) {
    const changed = await this.announcements.change(id, announcement);
    await this.audit.record('announcement-changed', admin.id, {
      title: changed.title,
    });
    return changed;
  }

  async removeAnnouncement(admin: User, id: string): Promise<void> {
    const { title } = await this.announcements.remove(id);
    await this.audit.record('announcement-removed', admin.id, { title });
  }

  /** The battle's player, if this admin may do something about it. */
  private async ownerOf(admin: User, battleId: string): Promise<User> {
    const [battle] = await this.db
      .select({ userId: battles.userId })
      .from(battles)
      .where(eq(battles.id, battleId));
    const owner = battle && (await this.users.findById(battle.userId));
    if (!owner) {
      throw new NotFoundException('No such battle');
    }
    if (owner.id !== admin.id) {
      await this.authorization.authorize(AdminPolicy, 'manage', admin, owner);
    }
    return owner;
  }
}
