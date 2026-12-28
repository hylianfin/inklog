import { Readable } from 'node:stream';
import { StringDecoder } from 'node:string_decoder';
import { createGunzip } from 'node:zlib';

/** Far more than any battle needs. Keeps a hostile file from filling memory. */
const MAX_LINE = 1_000_000;
/** A small file can unpack to almost anything. This is over 100,000 battles. */
const MAX_UNPACKED = 1024 ** 3;

export class UnreadableFileError extends Error {}

/**
 * The lines of a stat.ink export, which has one battle on each. The download is
 * gzipped, but some browsers unpack it while saving, so both forms work.
 */
export async function* readLines(file: Buffer): AsyncGenerator<string> {
  const isGzipped = file[0] === 0x1f && file[1] === 0x8b;
  const source = Readable.from([file]);
  const chunks: AsyncIterable<Buffer> = isGzipped
    ? source.pipe(createGunzip())
    : source;
  const decoder = new StringDecoder('utf8');
  let rest = '';
  let unpacked = 0;
  try {
    for await (const chunk of chunks) {
      unpacked += chunk.length;
      if (unpacked > MAX_UNPACKED) {
        throw new UnreadableFileError('This file is too large to import.');
      }
      const lines = (rest + decoder.write(chunk)).split('\n');
      rest = lines.pop()!;
      if (rest.length > MAX_LINE) {
        throw new UnreadableFileError("This isn't a stat.ink battle export.");
      }
      yield* lines.filter((line) => line.trim() !== '');
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error) {
      throw new UnreadableFileError(
        'This file is damaged or incomplete. Download it from stat.ink again.',
      );
    }
    throw error;
  }
  rest += decoder.end();
  if (rest.trim() !== '') {
    yield rest;
  }
}
