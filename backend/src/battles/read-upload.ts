import { BadRequestException } from '@nestjs/common';
import { decode } from '@msgpack/msgpack';
import type { Request } from 'express';
import type { z } from 'zod';
import { readBody } from '../read-body.js';

/**
 * Reads what an uploader sent: MessagePack, sometimes with screenshots in it,
 * or JSON. `isTest` is for uploads that should only be checked, not saved.
 */
export async function readUpload<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ data: z.output<T>; isTest: boolean }> {
  const body = await parseBody(request);
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues.map(
        (issue) => `${issue.path.join('.')}: ${issue.message}`,
      ),
    );
  }
  return { data: result.data, isTest: isTestRun(body) };
}

async function parseBody(request: Request): Promise<unknown> {
  if (!request.is('application/x-msgpack')) {
    return request.body;
  }
  const body = await readBody(request, 10);
  try {
    // A few bytes can claim to be a list of billions.
    return decode(body, { maxArrayLength: 1000, maxMapLength: 1000 });
  } catch {
    throw new BadRequestException('The body is not valid MessagePack');
  }
}

const isTestRun = (body: unknown) =>
  typeof body === 'object' &&
  body !== null &&
  'test' in body &&
  // stat.ink's older formats have the last two.
  ['yes', true, 'validate', 'dry_run'].includes(body.test as string | boolean);

/** Uploaders tell a new battle from a repeated one by `created_at`. */
export const uploadedAt = (date: Date) => ({
  time: Math.floor(date.getTime() / 1000),
  iso8601: date.toISOString(),
});
