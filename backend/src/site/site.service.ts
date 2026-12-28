import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../database/database.js';
import { siteSettings } from '../database/schema.js';

export interface SiteSettings {
  notice: string | null;
  signUpsPaused: boolean;
  uploadsPaused: boolean;
}

/** How long another server may keep using the old settings. */
const FRESH_MS = 15_000;

/** What admins can change about the site while it runs. */
@Injectable()
export class SiteService {
  private known?: { settings: SiteSettings; at: number };

  constructor(@InjectDrizzle() private readonly db: Database) {}

  async settings(): Promise<SiteSettings> {
    if (!this.known || Date.now() - this.known.at > FRESH_MS) {
      const [row] = await this.db.select().from(siteSettings).limit(1);
      this.remember({
        notice: row?.notice ?? null,
        signUpsPaused: row?.signUpsPaused ?? false,
        uploadsPaused: row?.uploadsPaused ?? false,
      });
    }
    return this.known!.settings;
  }

  async change(changes: Partial<SiteSettings>): Promise<SiteSettings> {
    const [{ id: _, ...settings }] = await this.db
      .insert(siteSettings)
      .values({ id: 1, ...changes })
      .onConflictDoUpdate({ target: siteSettings.id, set: changes })
      .returning();
    this.remember(settings);
    return settings;
  }

  async refuseWhileSignUpsPaused(): Promise<void> {
    if ((await this.settings()).signUpsPaused) {
      throw new ServiceUnavailableException(
        'New accounts are paused for now. Please try again later',
      );
    }
  }

  async refuseWhileUploadsPaused(): Promise<void> {
    if ((await this.settings()).uploadsPaused) {
      throw new ServiceUnavailableException(
        'Adding battles is paused for now. Please try again later',
      );
    }
  }

  private remember(settings: SiteSettings) {
    this.known = { settings, at: Date.now() };
  }
}
