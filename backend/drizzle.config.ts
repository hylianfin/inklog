import { readFileSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

const ca = process.env.DATABASE_CA_CERT;
const url = new URL(process.env.DATABASE_URL || 'postgres://localhost/inklog');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './drizzle',
  schemaFilter: ['inklog'],
  dbCredentials: ca
    ? {
        host: url.hostname,
        port: Number(url.port || 5432),
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        database: url.pathname.slice(1),
        ssl: { ca: readFileSync(ca, 'utf8') },
      }
    : { url: url.href },
});
