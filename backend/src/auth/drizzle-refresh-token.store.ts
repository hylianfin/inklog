import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, lte } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { refreshTokens, tokenFamilies } from '../database/schema.js';

/**
 * Keeps the refresh tokens of apps in Postgres. A family is one login of one
 * app: revoking it also covers a token that is saved a moment later.
 */
@Injectable()
export class DrizzleRefreshTokenStore implements RefreshTokenStore {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(refreshTokens)
      .innerJoin(tokenFamilies, eq(tokenFamilies.id, refreshTokens.familyId))
      .where(eq(refreshTokens.id, id));
    if (!row) {
      return undefined;
    }
    const { refresh_tokens: token, token_families: family } = row;
    return {
      id: token.id,
      familyId: family.id,
      userId: family.userId,
      createdAt: token.createdAt,
      expiresAt: token.expiresAt,
      familyExpiresAt: family.expiresAt,
      ...(token.usedAt && { usedAt: token.usedAt }),
      ...(token.claims && { claims: token.claims }),
    };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .insert(tokenFamilies)
        .values({
          id: record.familyId,
          userId: record.userId,
          expiresAt: record.familyExpiresAt,
        })
        .onConflictDoNothing();
      await tx.insert(refreshTokens).values(record);
    });
    // Their tokens go with them.
    await this.db
      .delete(tokenFamilies)
      .where(lte(tokenFamilies.expiresAt, record.createdAt));
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const marked = await this.db
      .update(refreshTokens)
      .set({ usedAt: at })
      .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.usedAt)))
      .returning({ id: refreshTokens.id });
    return marked.length > 0;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.db
      .update(tokenFamilies)
      .set({ revoked: true })
      .where(eq(tokenFamilies.id, familyId));
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const [family] = await this.db
      .select({ revoked: tokenFamilies.revoked })
      .from(tokenFamilies)
      .where(eq(tokenFamilies.id, familyId));
    return family?.revoked ?? false;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.db
      .update(tokenFamilies)
      .set({ revoked: true })
      .where(eq(tokenFamilies.userId, userId));
  }
}
