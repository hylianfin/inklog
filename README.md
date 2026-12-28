<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/public/inklog-logo-dark.svg">
    <img src="frontend/public/inklog-logo.svg" alt="Inklog" width="340">
  </picture>
  <p><b>A battle log for Splatoon 1, 2 and 3. Every battle you play, and what it says about how you play.</b></p>
  <p>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/hylianfin/inklog?color=6a1ee6" alt="License"></a>
    <a href="https://github.com/hylianfin/inklog/issues"><img src="https://img.shields.io/github/issues/hylianfin/inklog?color=6a1ee6" alt="Open issues"></a>
  </p>
  <p><a href="https://inklog-app.vercel.app"><b>Open Inklog</b></a> · <a href="https://github.com/hylianfin/inklog/releases/latest">Download for Mac and Windows</a> · <a href="https://inklog-app.vercel.app/uploaders">Upload automatically</a> · <a href="backend/README.md">API</a></p>
  <a href="https://inklog-app.vercel.app"><img src="docs/home.webp" alt="The home page, with the latest public battles" width="100%"></a>
</div>

<br>

Inklog keeps your battles and Salmon Run shifts, and turns them into stats. Apps made for stat.ink, such as s3s, work with it once you change their address.

<details>
<summary><b>Features</b></summary>

- Battle pages with everyone's weapons and numbers, and your own gear and abilities
- Detailed stats: a score against the others in your battles, your win rate, your best time of day and your teammates
- Salmon Run shifts, with totals
- Look up any player by their name in the game, even if they're not on Inklog
- See the battles that others uploaded with you in them
- The meta: how often every weapon is used, and how often it wins
- Upload with an app, import from stat.ink, or log a battle by hand with its replay code

</details>

<details>
<summary><b>Screenshots</b></summary>
<br>
<img src="docs/battle.webp" alt="A battle, with the score, the gear and both teams" width="100%">
<img src="docs/stats.webp" alt="A player's detailed stats" width="100%">
</details>

## What's inside

| Folder | What it is | Built with |
| --- | --- | --- |
| [`frontend`](frontend) | The website | Next.js, React, Tailwind, shadcn/ui |
| [`backend`](backend) | The API and the database | NestJS, Drizzle, Postgres on Supabase |
| [`desktop`](desktop) | The app that uploads your battles for you | Rust, Tauri |

## Run it

You need Node.js 24 and a Supabase project. Start with the API:

```bash
git clone https://github.com/hylianfin/inklog.git
cd inklog/backend
npm install
cp .env.example .env    # then fill in DATABASE_URL and API_KEY_SECRET
npm run db:migrate
npm run start:dev
```

Then start the website in a second terminal, and open http://localhost:3000:

```bash
cd inklog/frontend
npm install
npm run dev
```

| Command | Folder | What it does |
| --- | --- | --- |
| `npm test` and `npm run test:e2e` | `backend` | Run the tests, without touching your database |
| `npm run lint` | `frontend`, `backend` | Check the code for mistakes |
| `npm run admin:add -- <handle>` | `backend` | Make a player an admin |
| `cargo tauri dev` | `desktop` | Start the desktop app |

## Bugs and ideas

[Open an issue](https://github.com/hylianfin/inklog/issues) and say what happened. If it's about security, don't post it there: send it with the [report form](https://inklog-app.vercel.app/report), which only the admins can read.

## License and thanks

The code is under the [GNU GPL v3](LICENSE). The pixel icons are by [hacceuee](https://github.com/hacceuee/s3-pixel-icons), under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Thanks to [stat.ink](https://github.com/fetus-hina/stat.ink), whose upload format Inklog uses, and to [s3s](https://github.com/frozenpandaman/s3s) and [s3si.ts](https://github.com/spacemeowx2/s3si.ts).

<p align="center"><sub>Made by fans, for fans. Inklog is not affiliated with, sponsored by or endorsed by Nintendo. Splatoon is a trademark of Nintendo.</sub></p>
