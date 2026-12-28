import { RULES, WEAPONS } from "./icons.js";

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

const $ = (id) => document.getElementById(id);

let status;
let games = [];
/** "battles", "salmon", "settings", or while setting up "connect" or "inklog". */
let view = "battles";
let filter = "all";
/** The games people picked. Without one, the newest is the big one. */
const picked = { battle: null, salmon: null };
let teamsOpen = false;
let replacingKey = false;
let rehearsal = null;
let syncing = false;
let progress = null;
let problem = null;

// Player names come from other people, so text only ever goes in as text.
function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value == null) continue;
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

// Swaps what's inside, and keeps the keyboard where it was.
function fill(place, ...children) {
  const focused = place.contains(document.activeElement) ? document.activeElement.id : null;
  place.replaceChildren(...children.filter((child) => child != null));
  if (focused) $(focused)?.focus({ preventScroll: true });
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

function when(game) {
  const played = new Date(game.playedAt);
  return `${dayName(played)} at ${time(played)}`;
}

function say(place, text) {
  place.textContent = text ?? "";
  place.hidden = !text;
}

// Black or white, whichever reads better. One of them always has a contrast
// of at least 4.5 to 1.
function textOn(ink) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const level = parseInt(ink.slice(at, at + 2), 16) / 255;
    return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}

// SplatNet can know a weapon before this app has a picture of it.
function picture(kind, name) {
  const file = { weapons: WEAPONS, modes: RULES }[kind][name];
  return file ? el("img", { src: `icons/${kind}/${file}.png`, alt: "" }) : null;
}

/* Sidebar */

const ICONS = {
  battles: ["M12 3c4 5 6 7.600 6 11a6 6 0 0 1-12 0c0-3.400 2-6 6-11Z"],
  salmon: ["M3 12c3.500-5 9-6 13-2.500L21 6v12l-5-3.500C12 18 6.500 17 3 12Z", "M8 11.500h.01"],
  settings: ["M4 7h9M17 7h3M4 17h3M11 17h9", "M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z", "M11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z"],
};

function icon(name) {
  const line = { fill: "none", stroke: "currentColor", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" };
  return svg("svg", { width: 22, height: 22, viewBox: "0 0 24 24", "aria-hidden": "true", ...line }, ...ICONS[name].map((d) => svg("path", { d })));
}

const ofKind = (kind) => games.filter((game) => game.kind === kind);

function pages() {
  const all = [
    ["battles", "Battles", ofKind("battle").length],
    ["salmon", "Salmon Run", ofKind("salmon").length],
    ["settings", "Settings", null],
  ];
  return all.map(([name, label, amount]) =>
    el(
      "button",
      { id: `page-${name}`, "aria-current": view === name ? "page" : null, onclick: () => open(name) },
      icon(name),
      el("span", {}, label),
      amount ? el("span", { class: "count" }, amount.toLocaleString()) : null,
    ),
  );
}

function who() {
  const player = status.account?.player;
  if (!player) return [];
  const facts = [player.level != null && `Level ${player.level}`, player.rank && `rank ${player.rank}`].filter(Boolean);
  const line = facts.join(", ");
  return [
    el("p", { class: "name" }, player.name ?? "Your account"),
    line ? el("p", {}, line[0].toUpperCase() + line.slice(1)) : null,
  ];
}

function howLong(seconds) {
  if (seconds < 100) return `${seconds} sec`;
  if (seconds < 100 * 60) return `${Math.round(seconds / 60)} min`;
  if (seconds < 48 * 3600) return `${Math.round(seconds / 3600)} h`;
  return `${Math.round(seconds / 86400)} days`;
}

const ranOut = () => status.account?.expires != null && status.account.expires * 1000 < Date.now();

/** How full the bottle is, and what it says under it. */
function tank() {
  const now = Math.floor(Date.now() / 1000);
  if (progress) {
    const { step, done, total } = progress;
    const doing = { save: "Saving", check: "Checking", send: "Sending" }[step];
    return { level: 8 + (80 * done) / Math.max(total, 1), title: doing, more: `Game ${done + 1} of ${total}` };
  }
  if (syncing) return { level: 5, title: "Checking", more: "Looking for new games" };
  if (!status.unlocked) return { level: 5, title: "Opening", more: "Waiting for your saved sign-in" };
  if (!status.account) return { level: 5, title: "Not connected", more: "" };
  if (ranOut() || status.stopped) return { level: 5, title: "Stopped", more: "New battles aren't coming in" };

  const last = status.lastSync ? `Synced ${howLong(Math.max(0, now - status.lastSync))} ago` : "Not synced yet";
  let next = "Automatic checks are off";
  if (status.sample) next = "These are made-up games";
  else if (status.nextSync) next = status.nextSync > now ? `Next in ${(status.nextSync - now).toLocaleString()} sec` : "Checking again soon";
  const more = `${last}\n${next}`;
  if (!status.uploads) return { level: 5, title: status.saved ? "Saved here only" : "No games yet", more };
  if (status.uploadProblem || status.waiting) return { level: 45, title: status.waiting ? `${status.waiting.toLocaleString()} waiting` : "Not sent", more };
  return { level: 88, title: "All sent", more: status.refused ? `${more}\n${count(status.refused, "game")} refused` : more };
}

function showTank() {
  const { level, title, more } = tank();
  // Setting up fills the bottle a step at a time instead.
  const step = view === "connect" ? 8 : needsKey() ? 36 : 62;
  $("ink").style.height = `${isSetup() ? (progress?.step === "send" ? level : step) : level}%`;
  if ($("state").textContent !== title) $("state").textContent = title;
  $("state-more").textContent = more;
}

function showSidebar() {
  fill($("who"), ...who());
  fill($("pages"), ...pages());
  $("sync").disabled = syncing || status.sample || !status.account;
  $("sync").textContent = syncing ? "Syncing" : "Sync now";
  const steps = [...$("steps").children];
  const at = view === "connect" ? 0 : needsKey() ? 1 : 2;
  steps.forEach((step, index) => {
    step.classList.toggle("done", index < at);
    if (index === at) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
  });
  showTank();
}

/* What needs doing, above everything else: a title, some text, and buttons. */

function notice() {
  const connect = () => connectWith(status.account?.method === "tokens" || !status.canSignIn ? "tokens" : "nintendo");
  const fixes = [...(status.account ? [["Try again", sync]] : []), ["Open settings", () => open("settings")]];
  if (problem) return ["That didn't work", String(problem), ...fixes];
  if (!status.unlocked) return null;
  if (!status.account) return ["You're not connected", "Connect your account to bring in new battles.", ["Connect", connect]];
  if (ranOut()) {
    const at = time(new Date(status.account.expires * 1000));
    return [`Your tokens ran out at ${at}`, "New battles stay on SplatNet 3 until you connect again. It only keeps your last 50 of each kind.", ["Connect again", connect]];
  }
  if (status.stopped) return ["Automatic checks stopped", status.stopped, ...fixes];
  if (status.keyRefused) return ["Inklog needs your new key", status.uploadProblem, ["Enter the new key", () => openInklog(true)]];
  if (status.uploadProblem) return ["Your games weren't sent", status.uploadProblem];
  if (!status.inklog && status.saved) return ["Your battles aren't sent to Inklog yet", "Add your API key to send them.", ["Add API key", () => openInklog()]];
  if (status.inklog && !status.uploads) return ["Nothing is uploaded yet", "Check your games first, then send them.", ["Check and upload", () => openInklog()]];
  return null;
}

function showNotice() {
  const words = isSetup() ? null : notice();
  $("notice").hidden = !words;
  if (!words) return $("notice").replaceChildren();
  const [title, text, ...buttons] = words;
  fill(
    $("notice"),
    el("div", {}, el("h2", {}, title), text ? el("p", {}, text) : null),
    ...buttons.map(([label, action], index) => el("button", { id: `notice-${index}`, onclick: action }, label)),
  );
}

/* Battles */

const OUTCOMES = { win: "Win", loss: "Loss", draw: "Draw", void: "Loss" };
const HEADLINES = { win: "Victory", loss: "Defeat", draw: "Draw", void: "Defeat" };
const mood = (outcome) => (outcome === "win" ? "won" : outcome === "draw" ? "even" : "");

const FILTERS = [
  ["all", "All"],
  ["regular", "Turf War"],
  ["anarchy", "Anarchy"],
  ["x", "X Battle"],
  ["challenge", "Challenges"],
  ["splatfest", "Splatfest"],
  ["private", "Private"],
];

const shownBattles = () => ofKind("battle").filter((game) => filter === "all" || game.group === filter);
const listOf = (kind) => (kind === "battle" ? shownBattles() : ofKind("salmon"));

function bigOne(kind) {
  const list = listOf(kind);
  return list.find((game) => game.key === picked[kind]) ?? list[0];
}

function pick(kind, key) {
  picked[kind] = key;
  const list = $(kind === "battle" ? "battle-list" : "shift-list");
  for (const row of list.querySelectorAll(".row")) {
    if (row.dataset.key === key) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
  }
  showBig(kind);
}

function pickFromList(kind, key) {
  pick(kind, key);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelector("main").scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
}

function stats(pairs) {
  return el(
    "dl",
    {},
    ...pairs.filter(([, fact]) => fact != null).map(([name, fact]) => el("div", {}, el("dt", {}, name), el("dd", {}, fact.toLocaleString()))),
  );
}

function sent(game) {
  if (game.upload === "refused") return `Inklog refused it: ${game.refusal}`;
  if (!status.uploads) return "Saved on this computer.";
  return game.upload === "sent" ? "Sent to Inklog." : "Waiting to be sent to Inklog.";
}

/** The buttons under the big game: its own ones, then to the ones around it. */
function actions(kind, game, ...own) {
  const list = listOf(kind);
  const at = list.indexOf(game);
  const step = (label, to) =>
    el("button", { id: `${kind}-${label}`, class: "plain-button", onclick: () => pick(kind, to.key), ...(to ? {} : { disabled: "" }) }, label);
  return el("div", { class: "actions" }, ...own, step("Newer", list[at - 1]), step("Older", list[at + 1]), el("p", {}, sent(game)));
}

function head(title, where, ...lines) {
  return el("div", { class: "big-head" }, el("h1", {}, title), el("div", { class: "where" }, el("p", {}, where), ...lines.map((line) => el("p", {}, line))));
}

const teamName = (team, index) => team.name ?? (index === 0 ? "Your team" : "Other team");

function battle(game) {
  const length = `${Math.floor(game.seconds / 60)}:${String(game.seconds % 60).padStart(2, "0")}`;
  const cutShort = game.teams.every((team) => team.score == null);
  const ending = cutShort ? "It ended early, so there's no score." : game.knockout ? `Knockout after ${length}.` : `Lasted ${length}.`;
  const uncounted = game.outcome === "void" ? " This loss didn't count." : "";
  const me = game.teams[0].players.find((player) => player.me);
  return [
    head(HEADLINES[game.outcome], `${game.rule} at ${game.stage}`, `${game.mode}. ${when(game)}.`, ending + uncounted),
    el(
      "div",
      { class: "pools" },
      ...game.teams.map((team, index) => {
        const pool = el("div", { class: "pool" }, el("strong", {}, team.score ?? ""), el("span", {}, teamName(team, index)));
        pool.style.background = team.ink;
        pool.style.color = textOn(team.ink);
        pool.style.flexGrow = team.share;
        return pool;
      }),
    ),
    me
      ? el(
          "div",
          { class: "mine" },
          el("div", { class: "weapon" }, picture("weapons", me.weapon), el("span", {}, el("strong", {}, me.weapon), el("span", {}, `${me.paint.toLocaleString()}p inked`))),
          me.tally ? stats([["Kills", me.tally.kills], ["Assists", me.tally.assists], ["Deaths", me.tally.deaths], ["Specials", me.tally.specials]]) : null,
        )
      : null,
    actions(
      "battle",
      game,
      el(
        "button",
        {
          id: "flip-teams",
          class: "plain-button",
          "aria-expanded": String(teamsOpen),
          onclick: () => {
            teamsOpen = !teamsOpen;
            showBig("battle");
          },
        },
        teamsOpen ? "Hide teams" : "Show teams",
      ),
    ),
    teamsOpen ? el("div", { class: "teams" }, ...game.teams.map(scoreboard)) : null,
  ];
}

function scoreboard(team, index) {
  const dot = svg("svg", { width: 12, height: 12, "aria-hidden": "true" }, svg("circle", { cx: 6, cy: 6, r: 6, fill: team.ink }));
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

/* Salmon Run */

const shiftMood = (game) => (game.cleared ? "won" : game.cleared == null ? "even" : "");
const shiftResult = (game) => (game.cleared == null ? "Left early" : game.cleared ? "Cleared" : "Failed");

function shift(game) {
  const waves = Array.from({ length: game.waves }, (_, index) => {
    const state = index < game.wavesCleared ? "cleared" : index === game.wavesCleared && game.cleared === false ? "failed" : "";
    const words = { cleared: "Cleared", failed: "Failed", "": game.cleared == null ? "Not known" : "Not reached" }[state];
    return el("div", { class: `pool ${state}` }, el("strong", {}, `Wave ${index + 1}`), el("span", {}, words));
  });
  return [
    head(shiftResult(game), `${game.shift} at ${game.stage}`, `${when(game)}.`, `Hazard ${game.hazardPercent}%.`),
    el("div", { class: "pools waves" }, ...waves),
    el(
      "div",
      { class: "mine" },
      stats([["Golden Eggs", game.goldenEggs], ["Power Eggs", game.powerEggs], ["Rescues", game.rescues], ["Rescued", game.rescued], ["Rank", game.grade]]),
    ),
    game.weapons.length ? el("ul", { class: "rentals" }, ...game.weapons.map((name) => el("li", {}, picture("weapons", name), name))) : null,
    actions("salmon", game),
  ];
}

/* The big one, and the list under it */

let drawn = {};

function showBig(kind) {
  const place = $(kind === "battle" ? "big-battle" : "big-shift");
  const game = bigOne(kind);
  // Every sync ends up here. Redrawing the same thing would read it out again.
  const around = game && listOf(kind).indexOf(game);
  const now = JSON.stringify([game, teamsOpen, status.uploads, around, listOf(kind).length, new Date().toDateString()]);
  if (drawn[kind] === now) return;
  drawn[kind] = now;
  place.className = `big ${game ? (kind === "battle" ? mood(game.outcome) : shiftMood(game)) : ""}`;
  fill(place, ...(game ? (kind === "battle" ? battle(game) : shift(game)) : []));
}

function row(game) {
  const isBattle = game.kind === "battle";
  const scores = isBattle ? game.teams.map((team) => team.score).filter((score) => score != null) : [];
  const waves = isBattle ? null : el("span", { class: "bars", "aria-hidden": "true" }, ...Array.from({ length: game.waves }, (_, index) => el("i", { class: index < game.wavesCleared ? "cleared" : "" })));
  return el(
    "button",
    {
      id: `row-${game.key}`,
      class: `row ${isBattle ? mood(game.outcome) : shiftMood(game)}`,
      "data-key": game.key,
      "aria-current": bigOne(game.kind) === game ? "true" : null,
      onclick: () => pickFromList(game.kind, game.key),
    },
    isBattle ? picture("modes", game.rule) : waves,
    el("span", { class: "what" }, el("strong", {}, isBattle ? game.rule : game.stage), el("span", {}, `${isBattle ? game.stage : `Hazard ${game.hazardPercent}%`}, ${time(new Date(game.playedAt))}`)),
    el(
      "span",
      { class: "result" },
      el("strong", {}, isBattle ? OUTCOMES[game.outcome] : shiftResult(game)),
      el("span", {}, isBattle ? scores.join(" to ") || "No score" : count(game.goldenEggs, "Golden Egg")),
    ),
  );
}

function record(played) {
  if (played[0].kind === "salmon") return count(played.length, "shift");
  const tally = (outcome) => played.filter((game) => game.outcome === outcome).length;
  const [wins, losses] = [tally("win"), tally("loss")];
  if (!wins && !losses) return count(played.length, "battle");
  return [wins && count(wins, "win"), losses && count(losses, "loss", "losses")].filter(Boolean).join(", ");
}

function showList(kind) {
  const place = $(kind === "battle" ? "battle-list" : "shift-list");
  const days = Map.groupBy(listOf(kind), (game) => new Date(game.playedAt).toDateString());
  const sections = [...days.values()].flatMap((played) => [
    el("div", { class: "day" }, el("h3", {}, dayName(new Date(played[0].playedAt))), el("p", {}, record(played))),
    el("div", { class: "rows" }, ...played.map(row)),
  ]);
  if (!sections.length) {
    const none = kind === "battle" ? "No battles yet. Press Sync now to bring in your last 50 of each kind." : "No shifts yet. Press Sync now to bring in your last 50.";
    sections.push(el("p", { class: "empty" }, none));
  }
  fill(place, ...sections);
}

function showFilters() {
  const battles = ofKind("battle");
  const used = FILTERS.filter(([group]) => group === "all" || battles.some((game) => game.group === group));
  $("filters").hidden = used.length < 3;
  fill(
    $("filters"),
    ...used.map(([group, name]) =>
      el(
        "button",
        {
          id: `filter-${group}`,
          "aria-pressed": String(group === filter),
          onclick: () => {
            filter = group;
            picked.battle = null;
            show();
          },
        },
        name,
      ),
    ),
  );
}

/* Settings */

const button = (id, label, onclick) => el("button", { id, class: "plain-button", onclick }, label);

function setting(title, text, ...buttons) {
  return el("div", { class: "setting" }, el("span", {}, el("strong", {}, title), text ? el("span", {}, text) : null), buttons.length ? el("span", { class: "buttons" }, ...buttons) : null);
}

function nintendoSettings() {
  const { account } = status;
  if (!status.unlocked) return [setting("Opening your saved sign-in", "Your computer may ask you first.")];
  if (!account) {
    return [
      setting("Not connected", "Sign in once and the app stays connected.", button("sign-in", "Sign in", () => connectWith("nintendo"))),
      setting("Use tokens instead", "For people who take their tokens out of the Switch app themselves.", button("paste", "Paste tokens", () => connectWith("tokens"))),
    ];
  }
  const name = account.player.name ?? "your account";
  if (account.method === "tokens") {
    const at = account.expires == null ? null : time(new Date(account.expires * 1000));
    const text = at == null ? "They last about six hours." : ranOut() ? `They ran out at ${at}.` : `They're good until ${at}.`;
    return [
      setting(`Using pasted tokens for ${name}`, text, button("paste", "Replace tokens", () => connectWith("tokens")), button("sign-out", "Forget tokens", disconnect)),
      setting("Sign in instead", "Then the app stays connected.", button("sign-in", "Sign in", () => connectWith("nintendo"))),
    ];
  }
  return [
    setting(`Signed in as ${name}`, "The app stays connected until you sign out.", button("sign-out", "Sign out", disconnect)),
    setting("Use tokens instead", "For people who take their tokens out of the Switch app themselves.", button("paste", "Paste tokens", () => connectWith("tokens"))),
  ];
}

function inklogSettings() {
  const { inklog, uploads, keyRefused, waiting, refused, inklogAddress } = status;
  const address = setting("Inklog's address", inklogAddress, button("change-address", "Change", () => openInklog(true)));
  if (!inklog) return [setting("Not sending to Inklog", "Add your API key to send your battles.", button("add-key", "Add API key", () => openInklog())), address];
  const text = keyRefused
    ? status.uploadProblem
    : !uploads
      ? "Nothing is uploaded yet."
      : waiting
        ? `${count(waiting, "game")} waiting to be sent.`
        : refused
          ? `Everything is sent, except ${count(refused, "game")} it refused.`
          : "Everything is sent.";
  return [
    setting(
      uploads ? `Sending to @${inklog.handle}` : `Connected as @${inklog.handle}`,
      text,
      ...[uploads ? null : button("check-games", "Check and upload", () => openInklog())].filter(Boolean),
      button("replace-key", keyRefused ? "Enter the new key" : "Replace key", () => openInklog(true)),
      button("remove-key", "Remove key", forgetKey),
    ),
    address,
  ];
}

function showSettings() {
  $("auto").checked = status.autoSync;
  $("every").hidden = !status.autoSync;
  if (document.activeElement !== $("seconds")) $("seconds").value = status.syncSeconds;
  $("less").disabled = status.syncSeconds <= 60;
  $("more").disabled = status.syncSeconds >= 3600;
  fill($("nintendo-settings"), ...nintendoSettings());
  fill($("inklog-settings"), ...inklogSettings());
}

async function change(command, details) {
  try {
    status = await invoke(command, details);
    problem = null;
  } catch (error) {
    problem = error;
  }
  show();
}

function setSeconds(value) {
  const seconds = Math.round(Number(value));
  // Not a number: leave the setting, and put it back in the box.
  if (!String(value).trim() || !Number.isFinite(seconds)) {
    $("seconds").value = status.syncSeconds;
    return;
  }
  const allowed = Math.min(3600, Math.max(60, seconds));
  $("seconds").value = allowed;
  if (allowed !== status.syncSeconds) {
    status.syncSeconds = allowed;
    change("set_sync_seconds", { seconds: allowed });
  }
}

$("auto").addEventListener("change", () => change("set_auto_sync", { on: $("auto").checked }));
$("less").addEventListener("click", () => setSeconds(status.syncSeconds - 30));
$("more").addEventListener("click", () => setSeconds(status.syncSeconds + 30));
$("seconds").addEventListener("change", () => setSeconds($("seconds").value));

const disconnect = () => change("disconnect");
const forgetKey = () => change("forget_inklog_key");

/* Connecting */

function connectWith(method) {
  document.querySelector(`[name=method][value=${method}]`).checked = true;
  say($("connect-problem"));
  open("connect");
}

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
$("back").addEventListener("click", () => open("battles"));

// Runs one step of connecting, with its button off until it's done.
async function attempt(pressed, step, place = $("connect-problem")) {
  say(place);
  pressed.disabled = true;
  try {
    await step();
  } catch (error) {
    say(place, String(error));
  }
  pressed.disabled = false;
}

// Next stop after signing in is Inklog, while the first sync runs.
async function connected() {
  problem = null;
  replacingKey = false;
  open(status.inklog ? "battles" : "inklog");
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

const needsKey = () => !status.inklog || status.keyRefused || replacingKey;

function openInklog(replace = false) {
  replacingKey = replace;
  rehearsal = null;
  say($("inklog-problem"));
  open("inklog");
}

function showInklog() {
  $("key-form").hidden = !needsKey();
  $("inklog-back").textContent = status.uploads || replacingKey ? "Back to your battles" : "Not now";
  if (document.activeElement !== $("address")) $("address").value = status.inklogAddress;
  $("find-key").href = `${status.inklogAddress.replace(/\/$/, "")}/settings#keys`;
  fill($("rehearsal"), ...(needsKey() ? [] : rehearsalView()));
}

function rehearsalView() {
  const words = (title, ...lines) => [el("h1", {}, title), ...lines.map((line) => el("p", { class: "lead" }, line))];
  const owner = `This key belongs to ${status.inklog.displayName || status.inklog.handle} (@${status.inklog.handle}).`;
  if (progress?.step === "send") return words("Sending your games", `Game ${progress.done + 1} of ${progress.total}. You can keep playing.`);
  if (progress?.step === "check") return words("Checking your games", `Game ${progress.done + 1} of ${progress.total}. Nothing is saved on Inklog yet.`);
  if (!rehearsal) {
    const go = el("button", { id: "rehearse", class: "main-button", onclick: rehearse }, syncing ? "Waiting for the sync to finish" : "Check my games");
    go.disabled = syncing;
    return [...words("Check your games first", owner, "Before anything is uploaded, Inklog can check all your games without saving them."), go];
  }

  const { games: total, listed, there, ready, refused } = rehearsal;
  const reasons = Object.entries(refused);
  const line = (label, amount) => el("div", {}, el("dt", {}, label), el("dd", {}, amount.toLocaleString()));
  return [
    ...words("Ready for the first upload", `Inklog checked your ${count(total, "game")} without saving them. This is what will happen.`),
    el(
      "dl",
      { class: "counts" },
      line("New games, ready to send", ready),
      line("Already on Inklog, won't be sent again", there),
      line("Refused by Inklog, stay on this computer", reasons.reduce((sum, [, amount]) => sum + amount, 0)),
    ),
    reasons.length ? el("ul", {}, ...reasons.map(([reason, amount]) => el("li", {}, `${count(amount, "game")}: ${reason}`))) : null,
    listed && !there && total
      ? el("p", { class: "box" }, "Inklog already has games on your account, but none of them match these. If you uploaded these games before, stop here, or they will show up twice.")
      : null,
    el("p", {}, "Inklog can't change a game once it's saved. After this, new games are sent every time the app syncs."),
    el("button", { id: "upload", class: "main-button", onclick: upload }, ready ? `Upload ${count(ready, "game")}` : "Send new games from now on"),
  ];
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
    if (!status.uploadProblem && view === "inklog") view = "battles";
  } catch (error) {
    say($("inklog-problem"), String(error));
  }
  rehearsal = null;
  await finished();
}

$("key-form").addEventListener("submit", (event) => {
  event.preventDefault();
  attempt(
    $("use-key"),
    async () => {
      status = await invoke("use_inklog_key", { key: $("key").value, address: $("address").value });
      $("key").value = "";
      rehearsal = null;
      replacingKey = false;
      // After a reset, uploading picks up where it stopped.
      if (status.uploads) view = "battles";
      show();
      if (status.uploads && !syncing) sync();
    },
    $("inklog-problem"),
  );
});
$("inklog-back").addEventListener("click", () => open("battles"));

/* Everything */

const isSetup = () => view === "connect" || view === "inklog";

function open(name) {
  view = name;
  show();
  document.querySelector("main").scrollTop = 0;
}

function show() {
  if (view !== "connect" && status.unlocked && !status.account && !games.length && view !== "settings") view = "connect";
  for (const name of ["battles", "salmon", "settings", "connect", "inklog"]) $(name).hidden = view !== name;
  document.body.classList.toggle("setup", isSetup());
  $("steps").hidden = !isSetup();
  showSidebar();
  showNotice();
  if (view === "battles") {
    showFilters();
    showBig("battle");
    showList("battle");
  }
  if (view === "salmon") {
    showBig("salmon");
    showList("salmon");
  }
  if (view === "settings") showSettings();
  if (view === "connect") showConnect();
  if (view === "inklog") showInklog();
}

async function refresh() {
  [status, games] = await Promise.all([invoke("status"), invoke("games")]);
  syncing = status.syncing;
  if (!shownBattles().length) filter = "all";
  // Redrawing the form would throw away what's being typed.
  if (view === "connect") showSidebar();
  else show();
}

async function sync() {
  if (syncing) return;
  syncing = true;
  problem = null;
  showSidebar();
  showNotice();
  try {
    await invoke("sync_now");
  } catch (error) {
    problem = error;
  }
  await finished();
}

async function finished() {
  progress = null;
  await refresh();
}

$("sync").addEventListener("click", sync);

await listen("syncing", () => {
  syncing = true;
  problem = null;
  showSidebar();
  showNotice();
  if (view === "inklog") showInklog();
});
await listen("progress", ({ payload }) => {
  progress = payload;
  if (view === "inklog") showInklog();
  // Show new games as they come in, a few at a time.
  if (progress.step === "save" && progress.done % 10 === 9) refresh();
  else showTank();
});
await listen("synced", finished);

document.documentElement.classList.toggle("mac", navigator.userAgent.includes("Mac"));
status = await invoke("status");
document.querySelector(`[name=method][value=${status.canSignIn ? "nintendo" : "tokens"}]`).checked = true;
await refresh();
setInterval(showTank, 1000);
