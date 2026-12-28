# InkLog backend

The API behind InkLog, a battle log for Splatoon, Splatoon 2 and Splatoon 3. NestJS 12, Drizzle and Postgres on Supabase.

## Set up

1. Copy `.env.example` to `.env`.
2. **Supabase:** create a project, then copy the connection string from **Connect > Session pooler** into `DATABASE_URL`, with your database password in it. Keep `DATABASE_CA_CERT` as it is: `supabase-ca.crt` is Supabase's public certificate, which lets the server check that it's really talking to Supabase.
3. **Discord:** in your app's **OAuth2** settings, add the redirect `http://localhost:3000/api/auth/discord/callback`. Copy the client ID and secret into `.env`.
4. Create the tables and start the server:

```bash
npm install
npm run db:migrate
npm run start:dev
```

The API runs on http://localhost:3001. The web app (`../frontend`) forwards `/api` to it, so players only ever talk to one address.

Supabase is only the database here. InkLog has its own sign-in, and its tables live in a schema called `inklog`, which Supabase doesn't publish through its web API. Leave it out of **Exposed schemas**.

## API

Everything is under `/api`. The web app signs in with a cookie. An API key only works for `v2` and `v3`.

| Path                                                           | What it does                                                                                                                                              |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST auth/age`                                                | Comes before signing up, also with Discord. Remembers in a cookie whether someone is old enough                                                           |
| `POST auth/sign-up`, `sign-in`, `sign-out`                     | Email and password                                                                                                                                        |
| `POST auth/token`, `auth/token/refresh`, `auth/token/revoke`   | Logging in for apps: a JWT for 15 minutes, and a refresh token that works once                                                                            |
| `GET auth/discord/login`                                       | Continue with Discord. `?link=true` connects it to the signed-in account                                                                                  |
| `GET auth/api-key`, `POST auth/api-key/reset`                  | A player's one key for uploaders: see it, or swap it for a new one                                                                                        |
| `v1/account`                                                   | Change the email or password, delete the account. `sessions` lists the browsers that are logged in, `activity` what happened lately. Only for the website |
| `POST v3/battle`, `GET v3/s3s/uuid-list`                       | The part of stat.ink's API that uploaders use                                                                                                             |
| `POST v2/battle`, `GET v2/user-battle?only=splatnet_number`    | The same for Splatoon 2, which splatnet2statink uses                                                                                                      |
| `POST v3/salmon`, `GET v3/salmon/uuid-list`                    | The same for Salmon Run shifts                                                                                                                            |
| `GET v3/key`                                                   | Whether an uploader key works, and whose it is. 401 if it doesn't                                                                                         |
| `v3/weapon`, `v3/stage`, `v3/salmon/weapon`                    | stat.ink's lists with names in every language, which s3si.ts needs. `npm run catalog:sync` refreshes them                                                 |
| `v1/players/:handle/shifts`, `v1/shifts/:id`                   | A player's Salmon Run shifts with totals, and one shift. `DELETE` removes your own. Only its uploader sees the names of the teammates                     |
| `v1/battles`                                                   | Everyone's latest public battles. Log a battle by hand (a replay code is enough), read, edit and delete battles                                           |
| `v1/battles/mentions`                                          | Public battles that others uploaded with the signed-in player in them                                                                                     |
| `v1/imports`                                                   | Import from stat.ink: `POST statink/file` or `statink/api`, then `GET :id` to follow it                                                                   |
| `v1/players?search=`, `v1/players/:handle`                     | Find players, see profiles, battles and follow. `me` is the signed-in player                                                                              |
| `v1/splashtags?search=`, `v1/splashtags/profile?name=&number=` | Find players by any part of their name in the game, on InkLog or not, and see what everyone's public battles say about them                               |
| `v1/players/:handle/stats/…`                                   | `summary`, `breakdown?by=weapon`, `trend`, `matchups`, `sessions`                                                                                         |
| `v1/feed`                                                      | Your battles and those of the players you follow                                                                                                          |
| `v1/teams`                                                     | Teams with invites, a shared feed and a leaderboard                                                                                                       |
| `v1/meta/weapons`                                              | Usage and win rate of every weapon across InkLog                                                                                                          |
| `v1/admin`                                                     | For admins only, see below                                                                                                                                |
| `v1/site`                                                      | The message for everyone, and whether sign-ups or uploads are paused                                                                                      |
| `v1/announcements`                                             | The newest news from the admins, for the front page                                                                                                       |
| `POST v1/reports`                                              | Report something to the admins, without an account too                                                                                                    |
| `v1/catalog`                                                   | Names of weapons, stages, modes and abilities                                                                                                             |

### Battles

Battles use [stat.ink's Splatoon 3 format](https://github.com/fetus-hina/stat.ink/wiki/Spl3-API:-Battle-%EF%BC%8D-Post), as JSON or MessagePack. InkLog adds an optional `inklog` object:

```json
{
  "inklog": {
    "mood": 4,
    "tags": ["scrim"],
    "replay_code": "R123-4567-89AB-CDEF",
    "party_size": 2
  }
}
```

An uploader made for stat.ink works once its address is changed from `https://stat.ink` to InkLog's. s3s and s3si.ts have that address in their code; the web app's `/uploaders` page explains how to change it for s3s. Battle screenshots aren't stored.

### Admins

Admins get an **Admin** page in the web app's account menu. Nobody can become one through the site or the API, only from here:

```bash
npm run admin:add -- <handle>
npm run admin:remove -- <handle>
```

Suspending someone logs them out, stops them from logging in and uploading, and makes their profile private, which hides their battles. Admins can't suspend or delete each other or themselves.

Under `v1/admin`:

| Path                         | What it does                                                                                                                                                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `overview`, `daily`          | The site in numbers, and what was added on each of the last 30 days                                                                                                                                              |
| `players`, `players/:handle` | Every account, and everything about one. `PUT` or `DELETE players/:id/suspension`, `DELETE players/:id/sessions` (log out everywhere), `players/:id/profile` (reset the name, bio and picture) and `players/:id` |
| `battles`                    | Public battles, `?written=true` for those with a note, link or tags. `DELETE battles/:id/note` or `battles/:id`                                                                                                  |
| `hidden`                     | Players who aren't on InkLog and asked not to be found. `PUT` or `DELETE` with their `name` and `number`                                                                                                         |
| `reports`                    | What visitors reported, and `reports/:id` for one. `PUT reports/:id/outcome` closes one, `DELETE` opens it again. Closed ones are deleted after a year                                                           |
| `imports`, `log`             | Everyone's imports and the audit log                                                                                                                                                                             |
| `announcements`              | News for the front page. `POST` adds one, `PUT` or `DELETE announcements/:id` changes or removes it                                                                                                              |
| `PATCH site`                 | Change the message for everyone, or pause sign-ups or uploads                                                                                                                                                    |

### Security

- **Website:** a cookie that scripts can't read. The database only has its SHA-256, and logging out ends it at once.
- **Apps:** a JWT (HS256) that works for 15 minutes, renewed with a refresh token. If a refresh token is used twice, it was copied, and that login ends. Tokens can't change how someone gets into their account, and don't open the admin area.
- **Uploaders:** one key per player that can only upload battles. It's made from `API_KEY_SECRET`, so the website can show it again while the database only has a hash.
- **Passwords:** 10 tries per account in 15 minutes, wherever they come from, and none of the ones that everyone guesses.
- **Audit log** (`inklog.audit_log`): logins, failed ones, changes to accounts and what admins do, for 90 days. It has the network (`84.12.7.0/24`) and not the address. Never log a password, a key or a token.

Before going online:

1. Set `NODE_ENV=production`, an `https` `WEB_ORIGIN` and a `JWT_SECRET` (`openssl rand -base64 48`). Keep the `API_KEY_SECRET` you have: with another one, players have to reset their uploader keys to see them. The server doesn't start without them.
2. Put a proxy in front of the web app that sets `X-Forwarded-For` itself (Vercel and Cloudflare do). Without one, anyone can make up an address and get around the limits per address.
3. Keep this server private: only the web app has to reach it. `HOST` is `127.0.0.1` unless you change it.
4. Make a new Discord client secret, and a database user that can only read and write the `inklog` schema.
5. Turn on backups in Supabase, and try to restore one.

### Privacy

- On a battle, only its owner sees the names of the other players, their own mood and their private note. Other players who are on InkLog with a public profile come with a link to it. InkLog knows them from the battles they upload, or else from the name in the game they fill in under Settings, which isn't checked.
- Anyone can look up a Splashtag (a name and its number) and see its totals and latest battles, even if that player never signed up. Those battles open, and show who uploaded them, but not the names of the others. Battles of private profiles and private lobbies don't count.
- A player on InkLog with a private profile can't be looked up by their Splashtag. InkLog knows it from the battles they upload.
- A private profile is open to its owner and to their teammates.
- The stat.ink token is used once, to check that the battles belong to the person importing them. It isn't stored.

stat.ink asks scripts to go slowly and blocks many data centers. API imports therefore run one at a time with a pause between pages, and may be refused once InkLog is hosted. File imports always work.

## Develop

```bash
npm test
npm run test:e2e
npm run lint
```

The e2e tests run on an in-memory Postgres and never touch the database in `.env`.

After changing `src/database/schema.ts`, run `npm run db:generate` and commit the new migration. After a game update, `npm run catalog:sync` refreshes the weapons and stages.

## The older games

Every battle has a `game`: `splatoon`, `splatoon-2` or `splatoon-3`. Lists of battles have all of them unless you ask for one with `?game=`. Statistics, `v1/meta` and `v1/catalog` are always about one game, Splatoon 3 if you don't say.

| Game       | Import from stat.ink                                | Uploader         | By hand |
| ---------- | --------------------------------------------------- | ---------------- | ------- |
| Splatoon   | A file. Its API can't prove whose battles are whose | No               | Yes     |
| Splatoon 2 | An API token. There's no file with everything       | splatnet2statink | Yes     |

`src/battles/older-battle-input.ts` reads both formats. Salmon Run is only for Splatoon 3.
