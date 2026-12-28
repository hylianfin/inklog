const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

const $ = (id) => document.getElementById(id);

let status;
let games = [];
let filter = "all";
let selected;
/** "games", "connect" or "inklog". */
let view = "games";
let rehearsal = null;
let syncing = false;
let progress = null;
let problem = null;

// Player names come from other people, so text only ever goes in as text.
function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value);
  }
  node.append(...children.filter((child) => child != null));
  return node;
}

function svg(tag, attributes, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function count(amount, one, many = `${one}s`) {
  return `${amount.toLocaleString()} ${amount === 1 ? one : many}`;
}

function time(date) {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function dayName(date) {
  const midnight = (day) => new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const days = Math.round((midnight(new Date()) - midnight(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  const year = date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" };
  return date.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", ...year });
}

function say(place, text) {
  place.textContent = text ?? "";
  place.hidden = !text;
}

/* Ink */

// Black or white, whichever reads better. One of them always has a contrast
// of at least 4.5 to 1.
function textOn(ink) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const level = parseInt(ink.slice(at, at + 2), 16) / 255;
    return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}

const EGGS = { golden: "#f0a81e", power: "#d6401f" };

function inks(game) {
  return game.kind === "battle" ? [game.teams[0].ink, game.teams.at(-1).ink] : [EGGS.golden, EGGS.power];
}

function inkBar(teams) {
  const [width, height] = [240, 7];
  const bar = svg("svg", { height, viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: "none", "aria-hidden": "true" });
  let start = 0;
  for (const { ink, share } of teams) {
    bar.append(svg("rect", { x: start * width, width: share * width, height, fill: ink }));
    start += share;
  }
  return bar;
}

// Pools of ink that meet in a wet edge. `share` sets how wide each one is, but
// never so narrow that its number doesn't fit.
function hero(pools) {
  return el(
    "div",
    { class: "hero" },
    ...pools.map(({ ink, share, figure, label }, index) => {
      const pool = el("div", { class: "pool" }, el("strong", {}, figure ?? ""), el("span", {}, label));
      pool.style.background = ink;
      pool.style.color = textOn(ink);
      pool.style.flexGrow = share;
      pool.style.zIndex = pools.length - index;
      if (index < pools.length - 1) {
        const edge = "M0 0H16C26 7 30 17 21 27S7 43 13 54 33 68 27 79 12 91 17 100H0Z";
        pool.append(svg("svg", { viewBox: "0 0 34 100", preserveAspectRatio: "none", "aria-hidden": "true" }, svg("path", { d: edge, fill: ink })));
      }
      return pool;
    }),
  );
}

/* Sidebar */

function connectWith(method) {
  view = "connect";
  document.querySelector(`[name=method][value=${method}]`).checked = true;
  say($("connect-problem"));
  show();
}

async function disconnect() {
  try {
    status = await invoke("disconnect");
    problem = null;
  } catch (error) {
    problem = error;
  }
  show();
}

function who() {
  const { account } = status;
  if (!status.unlocked) {
    return [
      el(
        "div",
        { class: "nobody" },
        el("h2", {}, "Opening your account"),
        navigator.userAgent.includes("Mac")
          ? el("p", {}, "Your Mac may ask whether Inklog can use the keychain. That's where your sign-in is saved.")
          : null,
      ),
    ];
  }
  if (!account) {
    return [
      el(
        "div",
        { class: "nobody" },
        el("h2", {}, "Not connected"),
        el("p", {}, "Connect your account to bring in new battles."),
        el("button", { onclick: () => connectWith("nintendo") }, "Sign in with Nintendo"),
        el("button", { onclick: () => connectWith("tokens") }, "Paste tokens"),
      ),
    ];
  }

  const { player, method, expires } = account;
  const splash = svg(
    "svg",
    { viewBox: "0 0 60 104", "aria-hidden": "true" },
    svg("path", { d: "M22 0C10 9 27 19 18 31S4 47 13 58 32 70 25 82 14 95 20 104H60V0Z" }),
  );
  const tag = el(
    "div",
    { class: "tag" },
    splash,
    el("p", {}, player.title ?? ""),
    el("p", { class: "name" }, player.name ?? "Your account"),
    el("p", { class: "number" }, player.number ? `#${player.number}` : ""),
  );
  const facts = [
    ["Level", player.level],
    ["Rank", player.rank],
    ["Wins", player.wins?.toLocaleString()],
  ].filter(([, fact]) => fact != null);

  const ranOut = expires != null && expires * 1000 < Date.now();
  let link = "Signed in with Nintendo.";
  if (method === "tokens") {
    const at = expires == null ? null : time(new Date(expires * 1000));
    link = at == null ? "Using pasted tokens." : ranOut ? `Your tokens ran out at ${at}.` : `Using pasted tokens, good until ${at}.`;
  }
  return [
    tag,
    facts.length ? el("dl", { class: "facts" }, ...facts.map(([name, fact]) => el("div", {}, el("dt", {}, name), el("dd", {}, String(fact))))) : null,
    el(
      "div",
      { class: "link" },
      el("p", {}, link),
      method === "tokens"
        ? el("button", { class: ranOut ? "" : "plain", onclick: () => connectWith("tokens") }, ranOut ? "Paste new tokens" : "Replace tokens")
        : null,
      el("button", { class: "plain", onclick: disconnect }, method === "tokens" ? "Forget tokens" : "Sign out"),
    ),
  ].filter(Boolean);
}

const FILTERS = [
  ["all", "All games"],
  ["regular", "Turf War"],
  ["anarchy", "Anarchy Battle"],
  ["x", "X Battle"],
  ["challenge", "Challenges"],
  ["splatfest", "Splatfest"],
  ["private", "Private Battle"],
  ["salmon", "Salmon Run"],
];

const groupOf = (game) => (game.kind === "salmon" ? "salmon" : game.group);
const shown = () => games.filter((game) => filter === "all" || groupOf(game) === filter);

function filters() {
  return FILTERS.map(([group, name]) => {
    const amount = group === "all" ? games.length : games.filter((game) => groupOf(game) === group).length;
    if (!amount) return null;
    const pick = () => {
      filter = group;
      view = "games";
      selected = shown()[0]?.key;
      show();
      $("list").scrollTop = 0;
    };
    const current = group === filter && view === "games" ? { "aria-current": "true" } : {};
    return el("button", { ...current, onclick: pick }, el("span", {}, name), el("span", {}, String(amount)));
  }).filter(Boolean);
}

function ago(seconds) {
  const minutes = Math.round((Date.now() / 1000 - seconds) / 60);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h ago`;
  return new Date(seconds * 1000).toLocaleDateString([], { day: "numeric", month: "long" });
}

function syncState() {
  if (progress) {
    const doing = { save: "Saving", check: "Checking", send: "Uploading" }[progress.step];
    return `${doing} game ${progress.done + 1} of ${progress.total}`;
  }
  if (syncing) return "Checking SplatNet 3";
  if (status.sample) return "These are made-up games.";
  return status.lastSync ? `Synced ${ago(status.lastSync)}.` : "Not synced yet.";
}

function showSidebar() {
  $("who").replaceChildren(...who(), ...[status.unlocked ? inklogLink() : null].filter(Boolean));
  $("filters").replaceChildren(...filters());
  $("state").textContent = syncState();
  $("auto").checked = status.autoSync;
  $("sync").disabled = syncing || status.sample || !status.account;
  say($("problem"), problem ?? (status.stopped && `Automatic sync stopped. ${status.stopped}`));
}

/* List */

const OUTCOMES = { win: "Win", loss: "Loss", draw: "Draw", void: "Void" };

function record(played) {
  const tally = (outcome) => played.filter((game) => game.outcome === outcome).length;
  const [wins, losses] = [tally("win"), tally("loss")];
  if (wins || losses) {
    return [wins && count(wins, "win"), losses && count(losses, "loss", "losses")].filter(Boolean).join(", ");
  }
  return count(played.length, played[0].kind === "salmon" ? "shift" : "game");
}

function row(game) {
  const battle = game.kind === "battle";
  const played = new Date(game.playedAt);
  const won = battle ? game.outcome === "win" : game.cleared;
  const scores = battle ? game.teams.map((team) => team.score).filter((score) => score != null) : [];
  return el(
    "button",
    {
      class: won ? "row win" : "row",
      "data-key": game.key,
      ...(game.key === selected ? { "aria-current": "true" } : {}),
      onclick: () => select(game.key),
    },
    el("span", { class: "outcome" }, battle ? OUTCOMES[game.outcome] : game.cleared == null ? "Left" : game.cleared ? "Clear" : "Fail"),
    el(
      "span",
      { class: "line" },
      el("strong", {}, battle ? game.rule : game.shift),
      el("span", { class: "score" }, battle ? scores.join(" – ") : count(game.goldenEggs, "egg")),
    ),
    el(
      "span",
      { class: "line faint" },
      el("span", {}, game.stage),
      el("time", { datetime: game.playedAt }, time(played)),
    ),
    battle ? inkBar(game.teams) : null,
  );
}

function showList() {
  const list = $("list");
  const focused = list.contains(document.activeElement);
  const days = Map.groupBy(shown(), (game) => new Date(game.playedAt).toDateString());
  const sections = [...days.values()].map((played) =>
    el(
      "section",
      {},
      el("div", { class: "day" }, el("h2", {}, dayName(new Date(played[0].playedAt))), el("p", {}, record(played))),
      ...played.map(row),
    ),
  );
  if (!sections.length && status.unlocked) {
    sections.push(el("p", { class: "empty" }, "No games yet. Press Sync now to bring in your last 50 battles of each kind."));
  }
  list.replaceChildren(...sections);
  if (focused) list.querySelector("[aria-current]")?.focus({ preventScroll: true });
}

function select(key) {
  selected = key;
  for (const button of $("list").querySelectorAll(".row")) {
    if (button.dataset.key === key) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
  showDetail();
  $("detail").scrollTop = 0;
}

$("list").addEventListener("keydown", (event) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const rows = [...$("list").querySelectorAll(".row")];
  const next = rows[rows.findIndex((button) => button.dataset.key === selected) + step];
  if (!next) return;
  select(next.dataset.key);
  next.focus();
});

/* Selected game */

function facts(pairs) {
  return el(
    "dl",
    { class: "mine" },
    ...pairs.filter(([, fact]) => fact != null).map(([name, fact]) => el("div", {}, el("dt", {}, name), el("dd", {}, String(fact)))),
  );
}

function when(game) {
  const played = new Date(game.playedAt);
  return `${dayName(played)} at ${time(played)}.`;
}

function sent(game) {
  if (!status.uploads) return "";
  const states = { waiting: "Waiting to be sent to Inklog.", sent: "Sent to Inklog." };
  return ` ${states[game.upload] ?? `Inklog refused it: ${game.refusal}`}`;
}

const teamName = (team, index) => team.name ?? (index === 0 ? "Your team" : "Opponents");

function battle(game) {
  const length = `${Math.floor(game.seconds / 60)}:${String(game.seconds % 60).padStart(2, "0")}`;
  const verb = { win: "Won", loss: "Lost", void: "Lost", draw: "Drew" }[game.outcome];
  const cutShort = game.teams.every((team) => team.score == null);
  const ending = cutShort ? "It ended early, so there's no score." : game.knockout ? `Knockout after ${length}.` : `Lasted ${length}.`;
  const uncounted = game.outcome === "void" ? " This loss didn't count." : "";
  const me = game.teams[0].players.find((player) => player.me);
  return [
    hero(game.teams.map((team, index) => ({ ink: team.ink, share: team.share, figure: team.score, label: teamName(team, index) }))),
    el(
      "div",
      { class: "story" },
      el("h1", {}, `${verb} ${game.rule} at ${game.stage}`),
      el("p", {}, `${game.mode}. ${when(game)} ${ending}${uncounted}${sent(game)}`),
      me &&
        facts([
          ["Weapon", me.weapon],
          ["Kills", me.tally?.kills],
          ["Assists", me.tally?.assists],
          ["Deaths", me.tally?.deaths],
          ["Specials", me.tally?.specials],
        ]),
      ...game.teams.map(scoreboard),
    ),
  ];
}

function scoreboard(team, index) {
  const dot = svg("svg", { width: 11, height: 11, "aria-hidden": "true" }, svg("circle", { cx: 5.5, cy: 5.5, r: 5.5, fill: team.ink }));
  const cell = (value) => el("td", {}, String(value));
  return el(
    "table",
    {},
    el("caption", {}, dot, teamName(team, index)),
    el("thead", {}, el("tr", {}, ...["Player", "Turf", "Kills", "Assists", "Deaths", "Specials"].map((name) => el("th", { scope: "col" }, name)))),
    el(
      "tbody",
      {},
      ...team.players.map(({ name, me, weapon, paint, tally }) =>
        el(
          "tr",
          me ? { class: "me" } : {},
          el("th", { scope: "row" }, name, el("span", {}, weapon)),
          cell(`${paint.toLocaleString()}p`),
          ...(tally ? [tally.kills, tally.assists, tally.deaths, tally.specials].map(cell) : [el("td", { colspan: 4 }, "Disconnected")]),
        ),
      ),
    ),
  );
}

function shift(game) {
  const title =
    game.cleared == null
      ? `Left ${game.shift} at ${game.stage}`
      : game.cleared
        ? `Cleared all ${game.waves} waves at ${game.stage}`
        : `Failed on wave ${game.wavesCleared + 1} at ${game.stage}`;
  return [
    hero([
      { ink: EGGS.golden, share: 0.5, figure: game.goldenEggs.toLocaleString(), label: "Golden Eggs you delivered" },
      { ink: EGGS.power, share: 0.5, figure: game.powerEggs.toLocaleString(), label: "Power Eggs" },
    ]),
    el(
      "div",
      { class: "story" },
      el("h1", {}, title),
      el("p", {}, `${game.shift}. ${when(game)}${sent(game)}`),
      facts([
        ["Hazard", `${game.hazardPercent}%`],
        ["Rescues", game.rescues],
        ["Rescued", game.rescued],
        ["Rank", game.grade],
      ]),
      facts([["Weapons", game.weapons.join(", ") || null]]),
    ),
  ];
}

function showDetail() {
  const game = games.find((game) => game.key === selected);
  if (game) {
    const [ours, theirs] = inks(game);
    const root = document.documentElement.style;
    root.setProperty("--ours", ours);
    root.setProperty("--ours-text", textOn(ours));
    root.setProperty("--theirs", theirs);
  }
  $("detail").replaceChildren(...(game ? (game.kind === "battle" ? battle(game) : shift(game)) : []));
}

/* Connecting */

function showConnect() {
  const method = document.querySelector("[name=method]:checked").value;
  $("by-nintendo").hidden = method !== "nintendo";
  $("by-tokens").hidden = method !== "tokens";
  $("not-set-up").hidden = status.canSignIn;
  $("agree").disabled = !status.canSignIn;
  $("open-nintendo").disabled = !status.canSignIn || !$("agree").checked;
  $("back").hidden = !status.account && !games.length;
}

for (const input of document.querySelectorAll("[name=method]")) {
  input.addEventListener("change", () => {
    say($("connect-problem"));
    showConnect();
  });
}
$("agree").addEventListener("change", showConnect);
$("back").addEventListener("click", () => {
  view = "games";
  show();
});

// Runs one step of connecting, with its button off until it's done.
async function attempt(button, step, place = $("connect-problem")) {
  say(place);
  button.disabled = true;
  try {
    await step();
  } catch (error) {
    say(place, String(error));
  }
  button.disabled = false;
}

// Next stop after signing in is Inklog, while the first sync runs.
async function connected() {
  view = status.inklog ? "games" : "inklog";
  problem = null;
  show();
  if (!status.sample) await sync();
}

$("open-nintendo").addEventListener("click", () =>
  attempt($("open-nintendo"), async () => {
    await invoke("start_sign_in", { agreed: $("agree").checked });
    $("link").disabled = $("finish-button").disabled = false;
    $("link").focus();
  }),
);

$("finish").addEventListener("submit", (event) => {
  event.preventDefault();
  attempt($("finish-button"), async () => {
    status = await invoke("finish_sign_in", { link: $("link").value });
    $("link").value = "";
    connected();
  });
});

$("by-tokens").addEventListener("submit", (event) => {
  event.preventDefault();
  attempt($("use-tokens"), async () => {
    status = await invoke("use_tokens", { gtoken: $("gtoken").value, bulletToken: $("bullet").value });
    $("gtoken").value = $("bullet").value = "";
    connected();
  });
});

/* Inklog */

function openInklog() {
  view = "inklog";
  rehearsal = null;
  say($("inklog-problem"));
  show();
}

function showInklog() {
  const needsKey = !status.inklog || status.keyRefused;
  $("key-form").hidden = !needsKey;
  $("inklog-back").textContent = status.inklog && !status.uploads ? "Not now" : "Back to your games";
  if (document.activeElement !== $("address")) $("address").value = status.inklogAddress;
  $("find-key").href = `${status.inklogAddress.replace(/\/$/, "")}/settings#keys`;
  $("rehearsal").replaceChildren(...(needsKey ? [] : rehearsalView()));
}

function rehearsalView() {
  const name = status.inklog.displayName || status.inklog.handle;
  const intro = el("p", {}, `This key belongs to ${name} (@${status.inklog.handle}).`);
  if (progress?.step === "send") {
    return [intro, el("p", {}, `Uploading game ${progress.done + 1} of ${progress.total}.`), el("progress", { max: progress.total, value: progress.done })];
  }
  if (progress?.step === "check") {
    return [
      intro,
      el("p", {}, `Inklog is checking game ${progress.done + 1} of ${progress.total}. Nothing is saved yet.`),
      el("progress", { max: progress.total, value: progress.done }),
    ];
  }
  if (!rehearsal) {
    return [
      intro,
      el("p", {}, "Before anything is uploaded, Inklog can check all your games without saving them."),
      el("button", { id: "rehearse", onclick: rehearse }, syncing ? "Waiting for the sync to finish" : "Check my games"),
    ].map((node) => {
      if (node.id === "rehearse") node.disabled = syncing;
      return node;
    });
  }

  const { games: total, listed, there, ready, refused } = rehearsal;
  const nodes = [intro];
  if (there) nodes.push(el("p", {}, `${there} of your ${count(total, "game")} are already on Inklog and won't be sent again.`));
  if (ready) nodes.push(el("p", {}, `${count(ready, "new game")} passed Inklog's check.`));
  const reasons = Object.entries(refused);
  if (reasons.length) {
    nodes.push(
      el("p", {}, "Inklog won't take these. They stay on this computer:"),
      el("ul", {}, ...reasons.map(([reason, amount]) => el("li", {}, `${count(amount, "game")}: ${reason}`))),
    );
  }
  if (listed && !there && total) {
    nodes.push(
      el(
        "p",
        { class: "notice" },
        "Inklog already has games on your account, but none of them match these. If you uploaded these games before, stop here, or they will show up twice.",
      ),
    );
  }
  nodes.push(
    el("p", { class: "hint" }, "Inklog can't change a game once it's saved. After this, new games are sent every time the app syncs."),
    el("button", { onclick: upload }, ready ? `Upload ${count(ready, "game")}` : "Send new games from now on"),
  );
  return nodes;
}

async function rehearse() {
  say($("inklog-problem"));
  syncing = true;
  progress = { step: "check", done: 0, total: status.waiting };
  show();
  try {
    rehearsal = await invoke("rehearse_upload");
  } catch (error) {
    say($("inklog-problem"), String(error));
  }
  await finished();
}

async function upload() {
  say($("inklog-problem"));
  syncing = true;
  progress = { step: "send", done: 0, total: rehearsal.games };
  show();
  try {
    status = await invoke("start_uploads");
    say($("inklog-problem"), status.uploadProblem);
    if (!status.uploadProblem) view = "games";
  } catch (error) {
    say($("inklog-problem"), String(error));
  }
  rehearsal = null;
  await finished();
}

async function forgetKey() {
  try {
    status = await invoke("forget_inklog_key");
  } catch (error) {
    problem = error;
  }
  show();
}

$("key-form").addEventListener("submit", (event) => {
  event.preventDefault();
  attempt(
    $("use-key"),
    async () => {
      status = await invoke("use_inklog_key", { key: $("key").value, address: $("address").value });
      $("key").value = "";
      rehearsal = null;
      // After a reset, uploading picks up where it stopped.
      if (status.uploads) view = "games";
      show();
      if (status.uploads && !syncing) sync();
    },
    $("inklog-problem"),
  );
});
$("inklog-back").addEventListener("click", () => {
  view = "games";
  show();
});

// The sidebar's part about Inklog.
function inklogLink() {
  const { inklog, uploads, uploadProblem, keyRefused, waiting, refused, saved } = status;
  if (!inklog) {
    if (!status.account && !saved) return null;
    return el("div", { class: "link" }, el("p", {}, "Your battles aren't sent to Inklog yet."), view === "inklog" ? null : el("button", { onclick: openInklog }, "Add Inklog API key"));
  }
  const open = `@${inklog.handle}`;
  let text = `Connected to Inklog as ${open}.`;
  if (uploadProblem) text = uploadProblem;
  else if (!uploads) text = `Connected to Inklog as ${open}. Nothing is uploaded yet.`;
  else if (waiting) text = `${count(waiting, "game")} waiting to go to Inklog as ${open}.`;
  else if (refused) text = `Sent to Inklog as ${open}, except ${count(refused, "game")} it refused.`;
  else text = `Everything is on Inklog as ${open}.`;
  return el(
    "div",
    { class: "link" },
    el("p", {}, text),
    view === "inklog" || (uploads && !keyRefused)
      ? null
      : el("button", { onclick: openInklog }, keyRefused ? "Enter the new key" : "Check and upload"),
    el("button", { class: "plain", onclick: forgetKey }, "Remove key"),
  );
}

/* Everything */

function show() {
  if (view === "games" && status.unlocked && !status.account && !games.length) view = "connect";
  for (const name of ["games", "connect", "inklog"]) $(name).hidden = view !== name;
  showSidebar();
  if (view === "connect") showConnect();
  if (view === "inklog") showInklog();
  if (view === "games") {
    showList();
    showDetail();
  }
}

async function refresh() {
  [status, games] = await Promise.all([invoke("status"), invoke("games")]);
  syncing = status.syncing;
  if (!shown().length) filter = "all";
  if (!shown().some((game) => game.key === selected)) selected = shown()[0]?.key;
  // Redrawing the form would throw away what's being typed.
  if (view === "connect") showSidebar();
  else show();
}

async function sync() {
  if (syncing) return;
  syncing = true;
  problem = null;
  showSidebar();
  try {
    await invoke("sync_now");
  } catch (error) {
    problem = String(error);
  }
  await finished();
}

async function finished() {
  progress = null;
  await refresh();
}

$("sync").addEventListener("click", sync);
$("auto").addEventListener("change", async () => {
  status = await invoke("set_auto_sync", { on: $("auto").checked });
  showSidebar();
});

await listen("syncing", () => {
  syncing = true;
  problem = null;
  showSidebar();
  if (view === "inklog") showInklog();
});
await listen("progress", ({ payload }) => {
  progress = payload;
  if (view === "inklog") showInklog();
  // Show new games as they come in, a few at a time.
  if (progress.step === "save" && progress.done % 10 === 9) refresh();
  else $("state").textContent = syncState();
});
await listen("synced", finished);

document.documentElement.classList.toggle("mac", navigator.userAgent.includes("Mac"));
status = await invoke("status");
document.querySelector(`[name=method][value=${status.canSignIn ? "nintendo" : "tokens"}]`).checked = true;
await refresh();
setInterval(showSidebar, 60_000);
