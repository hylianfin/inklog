// Copies the secrets in .env to this folder's Vercel project, for production.
// First: npx vercel login, then npx vercel link. It never prints a value.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { parseEnv } from 'node:util';
import { readFileSync } from 'node:fs';

const env = parseEnv(readFileSync('.env', 'utf8'));

const database = new URL(env.DATABASE_URL);
if (database.hostname.endsWith('.pooler.supabase.com')) {
  // The transaction pooler, made for many servers that come and go.
  database.port = '6543';
}

const secrets = {
  DATABASE_URL: database.href,
  API_KEY_SECRET: env.API_KEY_SECRET,
  DISCORD_CLIENT_ID: env.DISCORD_CLIENT_ID,
  DISCORD_CLIENT_SECRET: env.DISCORD_CLIENT_SECRET,
  // Production has one of its own. Running this again signs apps out for a
  // moment: they get a new token by themselves.
  JWT_SECRET: env.JWT_SECRET || randomBytes(48).toString('base64'),
};

for (const [name, value] of Object.entries(secrets)) {
  if (!value) {
    console.error(`${name} is missing from .env`);
    process.exit(1);
  }
  const { status } = spawnSync(
    'npx',
    [
      ['--yes', 'vercel', 'env', 'add', name],
      ['--environment', 'production', '--sensitive', '--force'],
    ].flat(),
    { input: value, stdio: ['pipe', 'ignore', 'inherit'] },
  );
  if (status !== 0) {
    console.error(`Vercel didn't take ${name}`);
    process.exit(1);
  }
  console.log(`${name} is set`);
}
