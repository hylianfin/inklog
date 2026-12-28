import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    hookTimeout: 30_000,
    // These win over .env, so the tests can't reach a real database. They use
    // the in-memory one that test/support/app.ts creates.
    env: {
      NODE_ENV: 'test',
      WEB_ORIGIN: 'http://localhost:3000',
      DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
      DATABASE_CA_CERT: '',
      API_KEY_SECRET: 'only-for-tests-only-for-tests-only-for-tests',
      DISCORD_CLIENT_ID: 'test-client',
      DISCORD_CLIENT_SECRET: 'test-secret',
    },
  },
});
