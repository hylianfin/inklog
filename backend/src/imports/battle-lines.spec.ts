import { gzipSync } from 'node:zlib';
import { readLines, UnreadableFileError } from './battle-lines.js';

const read = async (file: Buffer) => {
  const lines: string[] = [];
  for await (const line of readLines(file)) {
    lines.push(line);
  }
  return lines;
};

describe('readLines', () => {
  it('reads plain and gzipped files, in one part or several', async () => {
    const expected = ['{"name":"なぎさ"}', '{"b":2}'];
    const text = `${expected[0]}\n\n${expected[1]}`;
    expect(await read(Buffer.from(text))).toEqual(expected);
    expect(await read(gzipSync(text))).toEqual(expected);
    expect(
      await read(
        Buffer.concat([
          gzipSync(`${expected[0]}\n`),
          gzipSync(`${expected[1]}\n`),
        ]),
      ),
    ).toEqual(expected);
  });

  it('gives up on a file without lines before it fills the memory', async () => {
    await expect(read(gzipSync(Buffer.alloc(50_000_000, 'a')))).rejects.toThrow(
      UnreadableFileError,
    );
  });

  it('tells a cut-off download from other failures', async () => {
    const file = gzipSync('{"a":1}\n'.repeat(100));
    await expect(read(file.subarray(0, file.length - 9))).rejects.toThrow(
      /damaged or incomplete/,
    );
  });
});
