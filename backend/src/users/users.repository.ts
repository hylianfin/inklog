import { randomInt } from 'node:crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import { isUniqueViolation, type Database } from '../database/database.js';
import { identities, users } from '../database/schema.js';
import { handleSchema, type User } from './user.js';

type NewUser = Pick<
  typeof users.$inferInsert,
  | 'handle'
  | 'displayName'
  | 'email'
  | 'emailVerified'
  | 'passwordHash'
  | 'avatarUrl'
>;

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async findById(id: string): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id));
    return row ? toUser(row) : null;
  }

  /** For signing in: nobody, while the account is suspended. */
  async findActive(id: string): Promise<User | null> {
    const user = await this.findById(id);
    return user?.suspendedAt ? null : user;
  }

  async findByHandle(handle: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.handle, handle.toLowerCase()));
    return row ? toUser(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    return (await this.findCredentials(email))?.user ?? null;
  }

  /** For password sign-in only. */
  async findCredentials(
    email: string,
  ): Promise<{ user: User; passwordHash: string | null } | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, normalizeEmail(email)));
    return row ? { user: toUser(row), passwordHash: row.passwordHash } : null;
  }

  async create(user: NewUser): Promise<User> {
    try {
      const [row] = await this.db
        .insert(users)
        .values({ ...user, email: normalizeEmail(user.email) })
        .returning();
      return toUser(row);
    } catch (error) {
      throw toConflict(error);
    }
  }

  async update(
    id: string,
    changes: Partial<
      Pick<
        User,
        | 'handle'
        | 'displayName'
        | 'bio'
        | 'isPublic'
        | 'splashtagName'
        | 'splashtagNumber'
        | 'email'
        | 'emailVerified'
      >
    >,
  ): Promise<User> {
    try {
      const [row] = await this.db
        .update(users)
        .set(
          changes.email
            ? { ...changes, email: normalizeEmail(changes.email) }
            : changes,
        )
        .where(eq(users.id, id))
        .returning();
      return toUser(row);
    } catch (error) {
      throw toConflict(error);
    }
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }

  /** Their battles, keys, follows and sessions go with them. */
  async remove(id: string): Promise<void> {
    await this.db.delete(users).where(eq(users.id, id));
  }

  async findByIdentity(
    provider: string,
    subject: string,
  ): Promise<User | null> {
    const [row] = await this.db
      .select({ user: users })
      .from(identities)
      .innerJoin(users, eq(users.id, identities.userId))
      .where(
        and(eq(identities.provider, provider), eq(identities.subject, subject)),
      );
    return row ? toUser(row.user) : null;
  }

  async linkIdentity(
    userId: string,
    provider: string,
    subject: string,
  ): Promise<void> {
    await this.db
      .insert(identities)
      .values({ provider, subject, userId })
      .onConflictDoNothing();
  }

  /** A free handle that resembles `name`, for people who arrive by Discord. */
  async suggestHandle(name: string): Promise<string> {
    const base =
      name
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 14) || 'player';
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = attempt ? `${base}_${randomInt(1000, 99999)}` : base;
      const { success } = handleSchema.safeParse(candidate);
      if (success && !(await this.findByHandle(candidate))) {
        return candidate;
      }
    }
    throw new ConflictException('Could not find a free name, please try again');
  }
}

const normalizeEmail = (email: string) =>
  email.trim().normalize('NFC').toLowerCase();

const toUser = ({
  passwordHash: _,
  ...user
}: typeof users.$inferSelect): User => user;

function toConflict(error: unknown) {
  if (!isUniqueViolation(error)) {
    return error;
  }
  if (isUniqueViolation(error, 'users_splashtag_idx')) {
    return new ConflictException(
      'Another player already filled in that name in the game. Upload a battle to show it’s you',
    );
  }
  return isUniqueViolation(error, 'users_email_key')
    ? new ConflictException('That email already has an account')
    : new ConflictException('That name is taken');
}
