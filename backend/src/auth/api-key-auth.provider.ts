import { createHash, createHmac, randomUUID } from 'node:crypto';
import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, lt, or } from 'drizzle-orm';
import type { Env } from '../config/env.js';
import type { Database } from '../database/database.js';
import { apiKeys } from '../database/schema.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

/**
 * Marks the routes that battle uploaders may call with an API key. A key is
 * ignored everywhere else, so one that leaks from an uploader's settings file
 * can't touch its owner's account.
 */
export const AcceptsApiKey = Reflector.createDecorator<void, true>({
  transform: () => true,
});

const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');

/** What its owner sees of a key. */
export interface ShownKey {
  /**
   * Null if API_KEY_SECRET was changed since: the key still works, but only a
   * reset gives one that can be shown.
   */
  key: string | null;
  createdAt: Date;
  lastUsedAt: Date | null;
}

/**
 * Not the package's ApiKeyProvider: uploaders made for stat.ink refuse a key
 * that isn't 43 characters long, which its `prefix_id_secret` keys aren't.
 */
@Injectable()
export class ApiKeyAuth extends AuthenticationProvider<User> {
  private readonly secret: string;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly users: UsersRepository,
    private readonly reflector: Reflector,
    config: ConfigService<Env, true>,
    registry: AuthenticationRegistry,
  ) {
    super();
    this.secret = config.get('API_KEY_SECRET', { infer: true });
    registry.registerProvider(this, { order: 2 });
  }

  /** A player's key, made the first time anyone asks for it. */
  async keyOf(userId: string): Promise<ShownKey> {
    const [row] = await this.db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.userId, userId));
    if (row) {
      return this.view(row);
    }
    await this.db
      .insert(apiKeys)
      .values({ userId, ...this.generate() })
      // Asked for twice at once: both get the first one.
      .onConflictDoNothing({ target: apiKeys.userId });
    return this.keyOf(userId);
  }

  async reset(userId: string): Promise<ShownKey> {
    const next = { ...this.generate(), createdAt: new Date() };
    const [row] = await this.db
      .insert(apiKeys)
      .values({ userId, ...next })
      .onConflictDoUpdate({
        target: apiKeys.userId,
        set: { ...next, lastUsedAt: null },
      })
      .returning();
    return this.view(row);
  }

  private generate() {
    const id = randomUUID();
    return { id, hash: hashKey(this.derive(id)) };
  }

  /**
   * Made from the secret, so that it can be shown again while the database only
   * has a hash. 256 bits happen to be 43 characters of base64url.
   */
  private derive(id: string) {
    return createHmac('sha256', this.secret).update(id).digest('base64url');
  }

  private view({
    id,
    hash,
    createdAt,
    lastUsedAt,
  }: typeof apiKeys.$inferSelect): ShownKey {
    const key = this.derive(id);
    return {
      key: hashKey(key) === hash ? key : null,
      createdAt,
      lastUsedAt,
    };
  }

  async authenticate(context: ExecutionContext) {
    const accepted = this.reflector.getAllAndOverride(AcceptsApiKey, [
      context.getHandler(),
      context.getClass(),
    ]);
    const header = this.header(context, 'authorization');
    if (!accepted || !header) {
      return null;
    }
    const [, key] = /^Bearer ([\w-]{43})$/i.exec(header) ?? [];
    // Looking the key up by its hash gives nothing away through timing.
    const [row] = key
      ? await this.db
          .select()
          .from(apiKeys)
          .where(eq(apiKeys.hash, hashKey(key)))
      : [];
    const user = row && (await this.users.findActive(row.userId));
    if (!user) {
      throw new AuthenticationError('invalid api key', {
        challenge: 'Bearer realm="inklog", error="invalid_token"',
      });
    }
    await this.touch(row.id);
    return { user };
  }

  /** Records use at most once a minute, to save a write per battle. */
  private async touch(id: string) {
    const now = new Date();
    const aMinuteAgo = new Date(now.getTime() - 60_000);
    await this.db
      .update(apiKeys)
      .set({ lastUsedAt: now })
      .where(
        and(
          eq(apiKeys.id, id),
          or(isNull(apiKeys.lastUsedAt), lt(apiKeys.lastUsedAt, aMinuteAgo)),
        ),
      );
  }
}
