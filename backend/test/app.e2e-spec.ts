import { createTestApp, type TestApp } from './support/app.js';

describe('App (e2e)', () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('reports its health', () =>
    app.http().get('/api/health').expect(200, { status: 'ok' }));

  it('serves the names of weapons and stages to anyone', async () => {
    const { body } = await app.http().get('/api/v1/catalog').expect(200);
    expect(body.weapons).toContainEqual(
      expect.objectContaining({ key: '52gal', name: '.52 Gal' }),
    );
  });

  it('keeps every other route behind sign-in', () =>
    app.http().get('/api/v1/feed').expect(401));
});
