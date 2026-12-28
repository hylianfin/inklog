import { createHash } from 'node:crypto';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const LIMIT = 10;
const WINDOW = 15 * 60 * 1000;
/** So that made-up emails can't fill the memory. */
const MOST_KEPT = 50_000;

/**
 * Limits how often a password can be guessed for one account. Limits per
 * address aren't enough for that: addresses are cheap, and can be made up
 * where no proxy vouches for them.
 *
 * It counts for emails without an account too, or the limit would tell which
 * ones have one. This lives in memory, so each server counts for itself.
 */
@Injectable()
export class PasswordAttempts {
  private readonly attempts = new Map<
    string,
    { count: number; until: number }
  >();

  /**
   * Counts one, before the password is checked, so that many at once don't slip
   * through. Resolves to whether this was the last one allowed.
   */
  start(email: string, now = Date.now()): { last: boolean } {
    const key = keyOf(email);
    let entry = this.attempts.get(key);
    if (!entry || entry.until <= now) {
      this.makeRoom(now);
      entry = { count: 0, until: now + WINDOW };
      this.attempts.set(key, entry);
    }
    if (entry.count >= LIMIT) {
      const minutes = Math.ceil((entry.until - now) / 60_000);
      throw new HttpException(
        `Too many tries. Wait ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}, or log in with Discord.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    entry.count++;
    return { last: entry.count === LIMIT };
  }

  /** The password was right. */
  succeed(email: string) {
    this.attempts.delete(keyOf(email));
  }

  private makeRoom(now: number) {
    if (this.attempts.size < MOST_KEPT) {
      return;
    }
    for (const [key, { until }] of this.attempts) {
      if (until <= now) this.attempts.delete(key);
    }
    // Still full: the oldest go first.
    for (const key of this.attempts.keys()) {
      if (this.attempts.size < MOST_KEPT) break;
      this.attempts.delete(key);
    }
  }
}

const keyOf = (email: string) =>
  createHash('sha256')
    .update(email.trim().normalize('NFC').toLowerCase())
    .digest('base64');
