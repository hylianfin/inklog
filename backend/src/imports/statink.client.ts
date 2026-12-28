import { setTimeout as wait } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';

const ORIGIN = 'https://stat.ink';
export const PAGE_SIZE = 100;
/** The most that stat.ink sends at once for Splatoon 2. */
export const SPLATOON_2_PAGE_SIZE = 50;

/** A failure the player can be told about as it is. */
export class StatinkError extends Error {}

/** Reads a player's battles from stat.ink. */
@Injectable()
export class StatinkClient {
  /**
   * stat.ink asks scripts to go slowly and never to run requests side by side.
   * ImportsService runs one import at a time, and this spaces its requests.
   */
  protected readonly delayMs: number = 2000;

  /** The ids of the latest battles of whoever owns the token. */
  async ownBattleIds(token: string): Promise<Set<string>> {
    const response = await this.get('/api/v3/s3s/uuid-list', {
      Authorization: `Bearer ${token}`,
    });
    this.refuseWrongToken(response);
    const ids = await this.json(response);
    return new Set(ids.map((id) => String(id).toLowerCase()));
  }

  /** One page of a player's battles, newest first. Pages start at 1. */
  async battles(screenName: string, page: number): Promise<unknown[]> {
    await wait(this.delayMs);
    const response = await this.get(
      `/@${screenName}/spl3/index.json?page=${page}`,
    );
    if (response.status === 404) {
      throw new StatinkError(
        `stat.ink has no player with the screen name ${screenName}.`,
      );
    }
    return this.json(response);
  }

  /**
   * Splatoon 2 battles of whoever owns the token, newest first: those before the
   * one with the number `olderThan`.
   */
  async splatoon2Battles(token: string, olderThan?: number) {
    await wait(this.delayMs);
    const query = new URLSearchParams({ count: String(SPLATOON_2_PAGE_SIZE) });
    if (olderThan !== undefined) query.set('older_than', String(olderThan));
    const response = await this.get(`/api/v2/user-battle?${query}`, {
      Authorization: `Bearer ${token}`,
    });
    this.refuseWrongToken(response);
    return this.json(response);
  }

  private refuseWrongToken(response: Response) {
    if (response.status === 401) {
      throw new StatinkError(
        "stat.ink didn't accept that API token. Copy it again from your stat.ink profile.",
      );
    }
  }

  private async get(path: string, headers: Record<string, string> = {}) {
    try {
      return await fetch(ORIGIN + path, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'InkLog-Importer/1.0',
          ...headers,
        },
        // Never carry a player's token to another address.
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new StatinkError(
        "InkLog couldn't reach stat.ink. Try again later, or import a file instead.",
      );
    }
  }

  private async json(response: Response): Promise<unknown[]> {
    const body: unknown = response.ok
      ? await response.json().catch(() => null)
      : null;
    if (!Array.isArray(body)) {
      // stat.ink turns away servers it takes for bots, with a page that isn't JSON.
      throw new StatinkError(
        `stat.ink refused the request (${response.status}). Import a file instead.`,
      );
    }
    return body;
  }
}
