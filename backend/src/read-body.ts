import { PayloadTooLargeException } from '@nestjs/common';
import type { Request } from 'express';

/**
 * Reads a file that was sent as the whole body. For use inside a route, and not
 * as a body parser, which would run before the login check and so buffer files
 * from anyone.
 */
export async function readBody(
  request: Request,
  megabytes: number,
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > megabytes * 1024 * 1024) {
      throw new PayloadTooLargeException(`That's over ${megabytes} MB`);
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
