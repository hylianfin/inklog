import type { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';

/** The web app's terms name it too, from its src/lib/legal.ts. */
const MINIMUM_AGE = 13;

const COOKIE = 'inklog_age';
const HOUR = 60 * 60 * 1000;

export const birthSchema = z.object({
  year: z.int().min(1900).max(2100),
  month: z.int().min(1).max(12),
});
export type BirthDto = z.infer<typeof birthSchema>;

/**
 * Without asking for the day, someone only counts as a year older once the
 * month of their birthday is over.
 */
export function isOldEnough({ year, month }: BirthDto, today = new Date()) {
  const months =
    (today.getUTCFullYear() - year) * 12 + (today.getUTCMonth() + 1 - month);
  return months > MINIMUM_AGE * 12;
}

/**
 * What this browser answered before. The cookie only says yes or no: when
 * someone was born isn't kept anywhere.
 */
export function ageAnswer(request: Request): 'yes' | 'no' | null {
  const cookies = request.headers.cookie?.split(/;\s*/) ?? [];
  if (cookies.includes(`${COOKIE}=no`)) {
    return 'no';
  }
  return cookies.includes(`${COOKIE}=yes`) ? 'yes' : null;
}

/** A "no" lasts longer, so that going back and trying another year won't do. */
export function rememberAge(
  request: Request,
  response: Response,
  oldEnough: boolean,
) {
  response.cookie(COOKIE, oldEnough ? 'yes' : 'no', {
    ...options(request),
    maxAge: oldEnough ? HOUR : 24 * HOUR,
  });
}

export const forgetAge = (request: Request, response: Response) =>
  response.clearCookie(COOKIE, options(request));

const options = (request: Request): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: request.secure,
  path: '/api/auth',
});
