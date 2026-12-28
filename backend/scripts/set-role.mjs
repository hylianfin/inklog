// Makes someone an admin, or a player again:
//   npm run admin:add -- <handle>
//   npm run admin:remove -- <handle>
import { readFileSync } from 'node:fs';
import pg from 'pg';

const [role, handle] = process.argv.slice(2);
if (!['admin', 'player'].includes(role) || !handle) {
  console.error('Usage: npm run admin:add -- <handle>');
  process.exit(1);
}
process.loadEnvFile();
const ca = process.env.DATABASE_CA_CERT;
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ...(ca && { ssl: { ca: readFileSync(ca, 'utf8') } }),
});
await client.connect();
const { rows } = await client.query(
  'update inklog.users set role = $1 where handle = $2 returning handle, role',
  [role, handle.replace(/^@/, '').toLowerCase()],
);
await client.end();
if (rows.length === 0) {
  console.error(`Nobody has the handle ${handle}`);
  process.exit(1);
}
console.log(`${rows[0].handle} is now: ${rows[0].role}`);
