import { z } from 'zod';
import type { users } from '../database/schema.js';

/** A user without their password hash, which never leaves UsersRepository. */
export type User = Omit<typeof users.$inferSelect, 'passwordHash'>;

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}

/** `me` is how the API addresses the signed-in player. */
const reservedHandles = new Set([
  'me',
  'admin',
  'api',
  'inklog',
  'support',
  'system',
]);

/**
 * Symbols from the Switch's keyboard, so that a handle can look like the name a
 * player has in the game. None of them means anything in a link. The web app
 * has the same list, in src/lib/validation.ts.
 */
const handleSymbols = '☆★♡♥♢♦♤♠♧♣♪♫◇◆○●◎□■△▲▽▼♀♂†∞※→←↑↓';
const symbols = new RegExp(`[${handleSymbols}]`, 'g');

export const handleSchema = z
  .string()
  .trim()
  // Phones add an invisible mark that turns a symbol such as ♥ into an emoji.
  .transform((handle) => handle.replace(/[\ufe0e\ufe0f]/g, '').toLowerCase())
  .pipe(
    z
      .string()
      .regex(
        new RegExp(`^[a-z0-9_${handleSymbols}]{3,20}$`),
        'use 3 to 20 letters, numbers, underscores or symbols like ☆',
      )
      .regex(/[a-z0-9]/, 'use at least one letter or number')
      // Nor with symbols around it: ☆admin☆ would look official.
      .refine(
        (handle) => !reservedHandles.has(handle.replace(symbols, '')),
        'that name is reserved',
      ),
  );

export const displayNameSchema = z.string().trim().min(1).max(40);
