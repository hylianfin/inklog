import { z } from 'zod';
import { displayNameSchema, handleSchema } from '../users/user.js';
import { isOwnName, isWeak } from './weak-passwords.js';

const TOO_WEAK = 'too easy to guess, pick another one';
const newPassword = z
  .string()
  .min(8, 'use at least 8 characters')
  .max(128)
  .refine((password) => !isWeak(password), TOO_WEAK);

export const signUpSchema = z
  .object({
    email: z.email().max(254),
    password: newPassword,
    handle: handleSchema,
    displayName: displayNameSchema.optional(),
  })
  .refine(
    ({ password, email, handle, displayName }) =>
      !isOwnName(password, [email, email.split('@')[0], handle, displayName]),
    { path: ['password'], message: TOO_WEAK },
  );
export type SignUpDto = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().max(254),
  password: z.string().max(128),
});
export type SignInDto = z.infer<typeof signInSchema>;

export const refreshSchema = z.object({ refreshToken: z.string().max(512) });
export type RefreshDto = z.infer<typeof refreshSchema>;

export const deleteAccountSchema = z.object({
  /** Not needed by someone who has only used Discord so far. */
  password: z.string().max(128).optional(),
});
export type DeleteAccountDto = z.infer<typeof deleteAccountSchema>;

export const changePasswordSchema = z.object({
  /** Not needed by someone who has only used Discord so far. */
  current: z.string().max(128).optional(),
  next: newPassword,
});
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;

export const changeEmailSchema = z.object({
  email: z.email().max(254),
  /** Not needed by someone who has only used Discord so far. */
  password: z.string().max(128).optional(),
});
export type ChangeEmailDto = z.infer<typeof changeEmailSchema>;
