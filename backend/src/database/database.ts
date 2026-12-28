import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

export type Database = NodePgDatabase;

/** Whether a query failed because a row with the same unique value exists. */
export function isUniqueViolation(error: unknown, constraint?: string) {
  // Drizzle wraps the driver's error.
  for (let e = error; e instanceof Error; e = e.cause) {
    if ('code' in e && e.code === '23505') {
      return !constraint || ('constraint' in e && e.constraint === constraint);
    }
  }
  return false;
}
