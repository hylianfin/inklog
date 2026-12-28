# Inklog desktop

Saves your Splatoon 3 battles and Salmon Run shifts from SplatNet 3 and sends them to Inklog. It does the job
[s3s](https://github.com/frozenpandaman/s3s) does for stat.ink, as an app with a window. Built with Rust and
[Tauri](https://tauri.app); the window is plain HTML, CSS and JavaScript with no build step.

## Status

Downloads for Mac and Windows are on the [releases page](https://github.com/hylianfin/inklog/releases). The Windows
version is built and tested automatically, but nobody has signed in with it yet.

| Part | State |
| --- | --- |
| Signing in with Nintendo, reading and saving battles | Works, tried with a real account on Switch app 3.6.0 |
| Pasting tokens | Works against a mock server. Not yet tried with real tokens |
| Sending to Inklog | The conversion matches s3s field by field. Works, tried with a real account |

## Run it

```bash
cargo install tauri-cli --locked   # once
cargo tauri dev                    # from this folder
INKLOG_SAMPLE=1 cargo tauri dev    # made-up player and games, no account needed
cargo tauri build                  # makes the .app and .dmg, or the installer on Windows
```

`INKLOG_SAMPLE` can also be `tokens`, `expired` or `none`, to see the app with pasted tokens, with tokens that ran out, or
with nobody connected.

Tests: `cargo test` in `src-tauri`.

## Two ways to connect

- **Sign in with Nintendo.** Once, and the app stays connected. Uses nxapi, see below.
- **Paste tokens.** A `gtoken`, and a `bulletToken` if you have one, taken out of the Switch app. They last about six
  hours. Nothing goes to nxapi.

## The nxapi registration

Since version 3.0.1 the Nintendo Switch app encrypts its sign-in. The app gets help with that from
[nxapi-znca-api](https://github.com/samuelthomas2774/nxapi-znca-api), a third-party service that wants every client
registered. `src-tauri/nxapi.json` holds this app's registration, the client "Inklog desktop" on
[nxapi-auth](https://nxapi-auth.fancy.org.uk/oauth/clients). Nothing in it is secret.

- `client_id`: must belong to a **public** client with the scopes `ca:gf ca:er ca:dr`
- `client_version`: sent as `X-znca-Client-Version`. It tells nxapi which version of the sign-in this app speaks. This is
  the value nxapi's own client sends for Switch app 3.6.0; older ones like `3.0.3` are refused as `incompatible_client`.
  nxapi plans to issue one per client, so use yours if you get one
- `contact`: where nxapi's maintainer can reach you. Sent with every request to nxapi

If any of these is empty, the app only offers pasted tokens.

nxapi's [terms](https://github.com/samuelthomas2774/nxapi-znca-api/blob/main/docs/public-api-terms.md) apply. Two that
shape the app: people must agree before their data goes to nxapi, and features that use it must be free.

## Sending to Inklog

After signing in, the app asks for the person's Inklog API key (43 characters, from Settings on the site). Every account
has one key, which stays the same until it's reset. The app keeps it in the keychain and finds out whose it is. Then:

1. **Check.** The app asks Inklog which games it has, and sends the rest with `test: "yes"`, which saves nothing.
2. **Upload.** Only after the person has seen the result and pressed the button. From then on every sync sends new games.

Inklog never changes a game once it's saved, so a mistake in `convert.rs` is permanent for every game sent with it. After
changing it, compare the result with what s3s makes of the same games:
`cargo run --example convert -- <path to games.sqlite>` prints the converted games and sends nothing.

Games get the same IDs as from s3s, so games that s3s already uploaded aren't added twice. A game that Inklog refuses is
marked with the reason and skipped. Any other failure leaves the games in the queue for the next sync, and never stops
battles from being saved. If the key was reset, the app asks for the new one and carries on.

The app uses `https://inklog-app.vercel.app` unless the person enters another address, such as `http://localhost:3000`
for one running on this computer. The address is in `inklog.rs` and in `capabilities/default.json`. It only sends the key over `https://`, or to this computer.

## How it works

| File | What it does |
| --- | --- |
| `nintendo.rs` | Sign-in and tokens |
| `splatnet.rs` | Reads history lists and game details |
| `store.rs` | The local log (SQLite), with SplatNet's full answer for every game |
| `sync.rs` | Works out what's new, saves it, uploads it |
| `convert.rs` | Turns SplatNet's answers into Inklog's upload format |
| `inklog.rs` | Talks to Inklog |
| `vault.rs` | The sign-in and the API key, in the keychain |
| `game.rs` | Turns SplatNet's answers into what the window shows |
| `lib.rs` | The app: commands for the window, automatic sync |

SplatNet only keeps the last 50 battles of each kind. A sync reads the 50 latest, and reads the list of every mode if any of
those is new: older games may be missing too, and only those lists say how an Anarchy series or X Battle set is going.

The sign-in is kept in the system keychain. macOS asks again after every rebuild, because a build that isn't signed with a
developer certificate counts as a new app each time. Games are in `games.sqlite` in the app's data folder, on macOS
`~/Library/Application Support/dev.inklog.desktop` and on Windows `%APPDATA%\dev.inklog.desktop`.

## Making a release

1. Raise `version` in both `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, run `cargo test` so `Cargo.lock`
   follows, and merge all three.
2. Push a tag with the same number: `git tag desktop-v0.2.0 && git push origin desktop-v0.2.0`

GitHub then tests the app on both systems, builds one `.dmg` for all Macs and one `.exe` installer for Windows, and
puts them in a draft on the releases page. Try them, then publish the draft. `.github/workflows/desktop.yml` does this. The builds aren't signed with a paid certificate, so macOS and
Windows both warn people the first time they open the app. `RELEASE_NOTES.md` tells them what to do.

While the app is open it syncs every 300 seconds. People can change that in Settings, from 60 to 3600 seconds, or turn it
off. `INKLOG_SAMPLE` never syncs.

## The window

The page is in `ui`: `index.html`, `app.css` and `app.js`. `icons.js` says which picture goes with a weapon or a rule, by the
English names SplatNet uses. After new weapons come out, copy the new pictures from `frontend/public/icons` and add their
names there. A weapon without a picture shows just its name. `cargo run --example cards` prints what the page gets for the
made-up games.

## When it stops working

Nintendo changes SplatNet a few times a year. "This app needs an update" usually means the query hashes at the top of
`splatnet.rs` are out of date. [s3si.ts](https://github.com/spacemeowx2/s3si.ts) is actively maintained and a good place
to find the new ones.

## Credit

The pixel icons in `ui/icons` are by [hacceuee](https://github.com/hacceuee/s3-pixel-icons), under
[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): free to use with credit, and only without making money. The
font in `ui/fonts` is [Figtree](https://github.com/erikdkennedy/figtree), under the
[SIL Open Font License 1.1](https://openfontlicense.org).

The SplatNet 3 protocol was worked out by the people behind [s3s](https://github.com/frozenpandaman/s3s),
[s3si.ts](https://github.com/spacemeowx2/s3si.ts) and [nxapi](https://github.com/samuelthomas2774/nxapi). This app was
written after reading the first two. Like them, it is licensed under GPLv3, see `LICENSE` at the top of the repository.
