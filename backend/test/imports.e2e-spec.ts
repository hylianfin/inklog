import { gzipSync } from 'node:zlib';
import { createTestApp, type TestApp } from './support/app.js';
import { exportedBattle } from './support/battles.js';

const line = (value: unknown) => JSON.stringify(value) + '\n';

describe('Importing from stat.ink (e2e)', () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterEach(() => vi.unstubAllGlobals());
  afterAll(() => app.close());

  const send = (cookie: string, file: Buffer) =>
    app
      .http()
      .post('/api/v1/imports/statink/file')
      .set('Cookie', cookie)
      .set('Content-Type', 'application/octet-stream')
      .send(file);
  const sendApi = (cookie: string, screenName = 'someone') =>
    app
      .http()
      .post('/api/v1/imports/statink/api')
      .set('Cookie', cookie)
      .send({ screenName, token: 'x'.repeat(43) });
  const finished = (cookie: string, id: string) =>
    vi.waitFor(
      async () => {
        const { body } = await app
          .http()
          .get(`/api/v1/imports/${id}`)
          .set('Cookie', cookie)
          .expect(200);
        expect(body.status).toMatch(/done|failed/);
        return body;
      },
      { timeout: 10_000, interval: 25 },
    );

  describe('from a file', () => {
    it('imports the download as it is, and skips what is already there', async () => {
      const cookie = await app.signUp('filer');
      const battles = Array.from({ length: 230 }, () => exportedBattle());
      // stat.ink adds to the file in separately compressed parts.
      const file = Buffer.concat([
        gzipSync(battles.slice(0, 200).map(line).join('')),
        gzipSync(battles.slice(200).map(line).join('') + '{"broken\n'),
        gzipSync(line(exportedBattle({ uuid: null }))),
      ]);
      const { body } = await send(cookie, file).expect(202);
      expect(await finished(cookie, body.id)).toMatchObject({
        status: 'done',
        imported: 231,
        skipped: 0,
        invalid: 1,
      });

      const again = await send(cookie, file).expect(202);
      expect(await finished(cookie, again.body.id)).toMatchObject({
        status: 'done',
        imported: 0,
        skipped: 231,
      });

      const list = await app
        .http()
        .get('/api/v1/players/filer/battles?limit=1')
        .expect(200);
      expect(list.body.battles[0]).toMatchObject({
        rule: { key: 'yagura', name: 'Tower Control' },
        result: 'lose',
        rankAfter: 's+',
        playedAt: '2026-12-01T12:00:00.000Z',
      });
    });

    it.each([
      [
        'the Salmon Run export',
        gzipSync(line({ uuid: 'x', stage: { key: 'aramaki' }, waves: [] })),
        /No Splatoon battles found/,
      ],
      [
        'a picture',
        Buffer.from('\x89PNG\r\n not a battle'),
        /No Splatoon battles/,
      ],
      [
        'half a download',
        gzipSync(line(exportedBattle())).subarray(0, 200),
        /damaged or incomplete/,
      ],
    ])('explains why %s fails', async (name, file, error) => {
      const cookie = await app.signUp(
        `wrong_${name.replace(/\W/g, '').slice(0, 12)}`.toLowerCase(),
      );
      const { body } = await send(cookie, file).expect(202);
      expect(await finished(cookie, body.id)).toMatchObject({
        status: 'failed',
        error: expect.stringMatching(error),
      });
    });

    it('needs a sign-in and the right content type', async () => {
      await send('', Buffer.from('x')).expect(401);
      const cookie = await app.signUp('typer');
      await app
        .http()
        .post('/api/v1/imports/statink/file')
        .set('Cookie', cookie)
        .send({ a: 1 })
        .expect(415);
    });
  });

  describe('from the API', () => {
    /** Stands in for stat.ink: `owned` are the battles the token is good for. */
    const statink = (battles: any[], owned: any[] = battles, status = 200) => {
      const requests: string[] = [];
      vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
        const url = new URL(input);
        requests.push(url.pathname + url.search);
        expect(url.origin).toBe('https://stat.ink');
        const headers = new Headers(init.headers);
        if (url.pathname === '/api/v3/s3s/uuid-list') {
          expect(headers.get('Authorization')).toBe(`Bearer ${'x'.repeat(43)}`);
          return Response.json(
            owned.map(({ uuid }) => uuid),
            { status },
          );
        }
        // The battle list is public: the token has no business there.
        expect(headers.has('Authorization')).toBe(false);
        // Past the end, stat.ink answers with its last page.
        const last = Math.max(1, Math.ceil(battles.length / 100));
        const page = Math.min(Number(url.searchParams.get('page')), last);
        return Response.json(battles.slice((page - 1) * 100, page * 100));
      });
      return requests;
    };

    it('imports every page, then only what is new', async () => {
      const cookie = await app.signUp('apier');
      const battles = Array.from({ length: 300 }, () => exportedBattle());
      const requests = statink(battles);
      const { body } = await sendApi(cookie).expect(202);
      expect(await finished(cookie, body.id)).toMatchObject({
        status: 'done',
        imported: 300,
      });
      expect(requests).toEqual([
        '/api/v3/s3s/uuid-list',
        ...[1, 2, 3, 4].map((page) => `/@someone/spl3/index.json?page=${page}`),
      ]);

      const next = statink([exportedBattle(), ...battles]);
      const again = await sendApi(cookie).expect(202);
      expect(await finished(cookie, again.body.id)).toMatchObject({
        status: 'done',
        imported: 1,
      });
      expect(next).toHaveLength(3); // the ids, one page with news, one without
    });

    it("refuses someone else's battles", async () => {
      const cookie = await app.signUp('thief');
      statink([exportedBattle()], [exportedBattle()]);
      const { body } = await sendApi(cookie, '@victim').expect(202);
      expect(await finished(cookie, body.id)).toMatchObject({
        status: 'failed',
        imported: 0,
        error: expect.stringMatching(/doesn't belong to victim/),
      });
    });

    it('says when the token is wrong, or stat.ink blocks the server', async () => {
      const cookie = await app.signUp('unlucky');
      statink([], [], 401);
      const wrong = await sendApi(cookie).expect(202);
      expect((await finished(cookie, wrong.body.id)).error).toMatch(
        /didn't accept that API token/,
      );
      vi.stubGlobal(
        'fetch',
        async () => new Response('<html>', { status: 403 }),
      );
      const blocked = await sendApi(cookie).expect(202);
      expect((await finished(cookie, blocked.body.id)).error).toMatch(
        /Import a file instead/,
      );
    });
  });
});
