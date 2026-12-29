import "@fontsource/lora/latin-500.css";
import "./style.css";
import "./metro.css";
import { tick, createState, restingTarget, tierOf } from "./core/engine.ts";
import { alchemy, calendarDate, dateLabel, general, harvest, months, nextSeason } from "./data/calendar.ts";
import type { EventSpec, NodeSpec } from "./core/types.ts";
import { mulberry32 } from "./core/rng.ts";
import { skyrim as world, mapGraph, narratives, DEFAULT_SEED } from "./data/skyrim.ts";
import { $, emblem, icon, neighbors, node, region, title, tone } from "./ui.ts";
import { createMap } from "./atlas.ts";

const active = new Set<string>();
const history: Record<string, number[]> = {};
const records: string[] = [];
let rng = mulberry32(DEFAULT_SEED);
let state = createState(world);
let selected = "whiterun";
let timer: number | undefined;
let noticeTimer: number;
const input = (id: string) => $<HTMLInputElement>(id);
const dialog = document.querySelector("dialog")!;
const format = (v: number) => (v > 0 ? "+" : "") + v.toFixed(1);
const mobile = window.matchMedia("(max-width: 800px)");
for (const i of document.querySelectorAll<HTMLElement>("i[data-icon]")) {
  i.outerHTML = icon(i.dataset.icon as Parameters<typeof icon>[0]);
}
let metroMode = false;
const atlas = createMap(
  (id, focus = false) => choose(id, focus),
  (open) => {
    if (open || !mobile.matches) $("inspector").hidden = false;
    showTab("itinerary");
  },
);

function record(message: string) {
  records.unshift(`<li><b>${dateLabel(state.day)} · Day ${state.day}</b>${message}</li>`);
}
function notify(message: string) {
  $("notice").textContent = message;
  $("notice").hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => ($("notice").hidden = true), 3000);
}

function step(days: number, events: EventSpec[] = []) {
  const options = {
    rng,
    narratives: narratives.filter((n) => active.has(n.id)),
    noise: input("noise").valueAsNumber,
    relaxScale: input("relax").valueAsNumber,
    seasonScale: input("season-scale").valueAsNumber,
  };
  for (let i = 0; i < days; i++) {
    state = tick(world, state, { ...options, events: i === 0 ? events : [] });
    for (const n of mapGraph.nodes) history[n.id].push(state.values[n.id]);
  }
  refresh();
}

function play(run: boolean) {
  clearInterval(timer);
  timer = run ? window.setInterval(() => step(1), 1000) : undefined;
  $("play").innerHTML = icon(run ? "pause" : "play");
  $("play").title = run ? "Pause" : "Play one day per second";
  $("play").setAttribute("aria-label", $("play").title);
}

function reset() {
  play(false);
  rng = mulberry32(DEFAULT_SEED);
  state = createState(world);
  active.clear();
  records.length = 0;
  $("active").hidden = $("notice").hidden = true;
  for (const box of document.querySelectorAll<HTMLInputElement>("#stories input")) box.checked = false;
  for (const n of mapGraph.nodes) history[n.id] = [state.values[n.id]];
  defaults();
  input("delta").value = "6";
  input("delta").setCustomValidity("");
  selected = "whiterun";
  $("inspector").hidden = mobile.matches;
  atlas.clearLine();
  showTab("neighbors");
  atlas.fit();
  refresh(true);
}
$("play").onclick = () => play(timer === undefined);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) play(false);
});
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-days]")) {
  b.onclick = () => {
    play(false);
    step(Number(b.dataset.days));
  };
}

// All names and descriptions rendered as markup are authored in the world data.
function row(n: NodeSpec, extra = icon("right"), subtitle = title(n.kind)) {
  const v = state.values[n.id];
  return `<button class="row" data-id="${n.id}">
    <span class="symbol">${emblem(n)}</span><span class="row-name">${n.name}<small>${subtitle}</small></span>
    <span class="points" style="--tone:${tone(v)}">${v.toFixed(1)}</span>${extra}</button>`;
}
function choose(id: string, focus = true) {
  if (dialog.open) dialog.close();
  closeTools();
  selected = id;
  $("inspector").hidden = false;
  $("inspector").scrollTop = 0;
  $("connections").scrollTop = 0;
  refresh(focus);
}
const points = (v: number) => String(Number(v.toFixed(1)));
const signed = (v: number) => (v > 0 ? "+" : "") + points(v);

function showDate() {
  const { weekday, season } = calendarDate(state.day);
  $("today").textContent = dateLabel(state.day);
  $("weekday").textContent = weekday;
  $("season").textContent = season;
  $("season-icon").innerHTML = icon(season);
  $("day").textContent = `Day ${state.day}`;
}

function showTarget() {
  const n = node(selected);
  const target = restingTarget(n, state.day, input("season-scale").valueAsNumber);
  $("rest").textContent = n.pinned ? "Fixed source" : `Target ${points(target)}`;
  const effect = $("season-effect");
  if (n.pinned || !n.seasonality) {
    effect.hidden = true;
    return;
  }
  effect.hidden = false;
  const { season } = calendarDate(state.day);
  const change = target - n.resting;
  const adjustment = change === 0 ? "No change" : signed(change) + " to target";
  effect.innerHTML = `${icon(season)} ${season} · ${n.seasonality.label}
    <b class="${change > 0 ? "up" : change < 0 ? "down" : ""}">${adjustment}</b>${icon("right")}`;
  effect.title = `Base target ${n.resting}. View the seasonal calendar.`;
}

function showCalendar() {
  const { weekday, season } = calendarDate(state.day);
  const scale = input("season-scale").valueAsNumber;
  $("calendar-date").innerHTML = `${icon(season)} ${weekday}, ${dateLabel(state.day)}`;
  $("season-table").innerHTML = months
    .filter((m, i) => i > 0 && m.season !== months[i - 1].season)
    .map((m) => {
      const changes = [harvest, alchemy, general].map((p) => p.bySeason[m.season] * scale);
      return `<tr ${m.season === season ? 'aria-current="true"' : ""}>
        <th scope="row">${icon(m.season)} ${m.season}<small>1 ${m.name}</small></th>
        ${changes.map((v) => `<td class="${v > 0 ? "up" : v < 0 ? "down" : ""}">${signed(v)}</td>`).join("")}
      </tr>`;
    })
    .join("");
  const next = nextSeason(state.day);
  $("calendar-note").textContent = `Strength ${scale.toFixed(1)}× · Next season begins ${dateLabel(next)}.`;
  $("next-season").textContent = `Advance to ${calendarDate(next).season} (+${next - state.day}d)`;
}
$("next-season").onclick = () => {
  dialog.close();
  step(nextSeason(state.day) - state.day);
};

function refresh(focus = false) {
  showDate();
  const total = mapGraph.nodes.reduce((sum, n) => sum + state.values[n.id], 0);
  $("mean").textContent = (total / mapGraph.nodes.length).toFixed(1);
  atlas.render(selected, state.values, focus);
  const n = node(selected),
    v = state.values[selected];
  const { capital, hold } = region(n);
  $("scene").style.backgroundImage = `url("${import.meta.env.BASE_URL}art/${capital.id}.webp")`;
  $("name").textContent = n.name;
  $("name").classList.toggle("long", n.name.length > 16);
  $("kind").innerHTML =
    `${emblem(n)} ${title(n.kind)}${n.kind === "hold" ? "" : " <span>·</span> " + hold.name}`;
  $("inspector").style.setProperty("--tone", tone(v));
  $("value").textContent = v.toFixed(1);
  $("tier").textContent = title(tierOf(v).label);
  showTarget();
  $("meter").firstElementChild!.setAttribute("style", `width:${v}%`);
  const adjacent = neighbors(n.id).sort((a, b) => b.incoming - a.incoming);
  $("count").textContent = String(adjacent.length);
  const list = $("connections");
  if (list.dataset.id !== selected) {
    list.dataset.id = selected;
    list.innerHTML = adjacent
      .map(({ other, sign, incoming }) => {
        const relation = sign > 0 ? "Trade" : "Predation";
        const rate = n.pinned ? "" : ` ${Number((incoming * 100).toFixed(2))}%/day`;
        return row(other, icon("right"), `${title(other.kind)} · ${relation}${rate}`);
      })
      .join("");
  } else updatePoints(list);
  if (!$("history").hidden) plot();
  if (!$("results").hidden) updatePoints($("results"));
}

function updatePoints(list: HTMLElement) {
  for (const b of list.querySelectorAll<HTMLElement>(".row")) {
    const val = state.values[b.dataset.id!];
    const points = b.querySelector<HTMLElement>(".points")!;
    points.textContent = val.toFixed(1);
    points.style.setProperty("--tone", tone(val));
  }
}

function plot() {
  const period = Number($<HTMLSelectElement>("period").value);
  const series = history[selected].slice(-period - 1);
  const start = state.day - series.length + 1;
  const end = series.length - 1;
  if (!end) {
    $("plot").innerHTML = `<p>Advance one day to start the chart.</p>`;
    $("summary").textContent = "";
    return;
  }
  const lo = Math.max(0, Math.floor(Math.min(...series)) - 2);
  const hi = Math.min(100, Math.ceil(Math.max(...series)) + 2);
  const points = series
    .map((v, i) => `${32 + (i / end) * 255},${12 + (108 * (hi - v)) / (hi - lo)}`)
    .join(" ");
  const bands = [];
  for (let day = start; day < state.day;) {
    const { season } = calendarDate(day);
    const until = Math.min(nextSeason(day), state.day);
    const x = 32 + ((day - start) / end) * 255;
    const width = ((until - day) / end) * 255;
    bands.push(`<g data-season="${season}">
      <rect x="${x}" y="12" width="${width}" height="108" opacity=".08"/>
      ${width >= 39 ? `<text x="${x + width / 2}" y="5" text-anchor="middle">${season}</text>` : ""}
    </g>`);
    day = until;
  }
  $("plot").innerHTML =
    `<svg viewBox="0 -6 292 153" role="img" aria-label="Prosperity from ${dateLabel(start)} to ${dateLabel(state.day)}">
    ${bands.join("")}
    ${[hi, (lo + hi) / 2, lo].map((v, i) => `<path d="M32 ${12 + i * 54}h255" stroke="#39434b"/><text x="0" y="${16 + i * 54}">${v}</text>`).join("")}
    <polygon points="32,120 ${points} 287,120" fill="var(--tone)" opacity=".1"/>
    <polyline points="${points}" fill="none" stroke="var(--tone)" stroke-width="1.8"/>
    <text x="32" y="142">${dateLabel(start)}</text><text x="287" y="142" text-anchor="end">${dateLabel(state.day)}</text></svg>`;
  $("summary").textContent =
    `${series[0].toFixed(1)} → ${series[end].toFixed(1)}  (${format(series[end] - series[0])})`;
}
const tabs = { trend: "history", neighbors: "connections", itinerary: "line-list" };
function showTab(tab: keyof typeof tabs) {
  for (const [id, panel] of Object.entries(tabs)) {
    $(id).classList.toggle("current", id === tab);
    $(id).setAttribute("aria-pressed", String(id === tab));
    $(panel).hidden = id !== tab;
  }
  if (tab === "trend") {
    plot();
    // On short screens the entire inspector scrolls behind the sticky action bar.
    const inspector = $("inspector");
    if (inspector.scrollHeight > inspector.clientHeight) inspector.scrollTop = inspector.scrollHeight;
  }
}
for (const id of Object.keys(tabs) as (keyof typeof tabs)[]) $(id).onclick = () => showTab(id);
$("period").onchange = plot;
$("dismiss").onclick = () => {
  $("inspector").hidden = true;
};
mobile.onchange = () => {
  $("inspector").hidden = mobile.matches;
};

const query = input("query");
function matches(text: string) {
  const q = text.trim().toLowerCase();
  return mapGraph.nodes.filter((n) => n.name.toLowerCase().includes(q));
}
function search() {
  const found = matches(query.value);
  $("results").hidden = false;
  $("results").innerHTML = found.map((n) => row(n)).join("") || "<p>No matches found.</p>";
}
function closeTools() {
  $("results").hidden = $("filters").hidden = true;
  $("layers").setAttribute("aria-expanded", "false");
  query.value = "";
  query.blur();
}
query.onfocus = query.oninput = search;
query.onkeydown = (ev) => {
  if (ev.key === "Enter" && matches(query.value).length) choose(matches(query.value)[0].id);
  if (ev.key === "ArrowDown") {
    ev.preventDefault();
    $("results").querySelector("button")?.focus();
  }
};
$("layers").onclick = () => {
  $("filters").hidden = !$("filters").hidden;
  $("layers").setAttribute("aria-expanded", String(!$("filters").hidden));
};
document.addEventListener("pointerdown", (ev) => {
  const target = ev.target as Element;
  if (!target.closest("#finder")) $("results").hidden = true;
  if (!target.closest(".layer-tool")) {
    $("filters").hidden = true;
    $("layers").setAttribute("aria-expanded", "false");
  }
});
document.addEventListener("keydown", (ev) => {
  if (dialog.open) return;
  if (ev.key === "Escape") {
    if (mobile.matches && $("filters").hidden && $("results").hidden) $("inspector").hidden = true;
    closeTools();
  }
  if (ev.key === "/" && document.activeElement !== query) {
    ev.preventDefault();
    closeTools();
    if (mobile.matches) $("inspector").hidden = true;
    query.focus();
  }
});
function switchMap(metro: boolean) {
  closeTools();
  if (metroMode === metro) {
    if (mobile.matches) $("inspector").hidden = true;
    atlas.fit();
    return;
  }
  metroMode = metro;
  for (const id of ["view-map", "view-metro"]) {
    const active = (id === "view-metro") === metro;
    $(id).classList.toggle("current", active);
    $(id).setAttribute("aria-pressed", String(active));
  }
  atlas.switchView(metro);
}
$("view-map").onclick = () => switchMap(false);
$("view-metro").onclick = () => switchMap(true);
for (const id of ["connections", "results", "entries"]) {
  $(id).onclick = (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>("[data-id]");
    if (b) choose(b.dataset.id!);
  };
}

// The ledger doubles as the movers list. Sort in either direction over the last seven ticks.
let sort = "score",
  direction = -1;
const category = $<HTMLSelectElement>("category");
const target = $<HTMLSelectElement>("target");
for (const kind of new Set(mapGraph.nodes.map((n) => n.kind))) {
  category.add(new Option(title(kind), kind));
  const group = document.createElement("optgroup");
  group.label = title(kind);
  for (const n of mapGraph.nodes.filter((n) => n.kind === kind && !n.pinned))
    group.append(new Option(n.name, n.id));
  target.append(group);
}
const sorts = document.querySelectorAll<HTMLButtonElement>("[data-sort]");
function ledger() {
  const change = (id: string) => state.values[id] - history[id][Math.max(0, state.day - 7)];
  const score = (id: string) => (sort === "score" ? state.values[id] : change(id));
  for (const b of sorts) {
    b.classList.toggle("sorted", sort === b.dataset.sort);
    b.dataset.direction = direction === 1 ? "↑" : "↓";
  }
  const list = matches(input("lookup").value).filter((n) => !category.value || n.kind === category.value);
  list.sort(
    (a, b) => direction * (sort === "name" ? a.name.localeCompare(b.name) : score(a.id) - score(b.id)),
  );
  $("entries").innerHTML =
    list
      .map((n) => {
        const d = change(n.id);
        return row(n, `<span class="change ${d > 0 ? "up" : d < 0 ? "down" : ""}">${format(d)}</span>`);
      })
      .join("") || "<p>No matches found.</p>";
  $("entries").scrollTop = 0;
}
for (const b of sorts)
  b.onclick = () => {
    direction = sort === b.dataset.sort ? -direction : b.dataset.sort === "name" ? 1 : -1;
    sort = b.dataset.sort!;
    ledger();
  };
input("lookup").oninput = category.onchange = ledger;

const effects: Record<string, string> = {
  whiterun_empire: "Lowers prosperity in Whiterun and its hold.",
  eastmarch_empire: "Weakens Eastmarch and the Stormcloak Army.",
  reach_famine: "Lowers prosperity in Markarth and the Reach.",
  rift_cleared: "Suppresses local bandit activity.",
  dark_brotherhood_destroyed: "Increases daily noise across Skyrim over time.",
  thieves_guild_restored: "Strengthens the guild and suppresses bandits across Skyrim.",
};
narratives.forEach((n) => {
  const label = document.createElement("label");
  label.innerHTML = `<span>${n.label}<small>${effects[n.id] ?? ""}</small></span><input type="checkbox" role="switch" />`;
  label.querySelector("input")!.onchange = (ev) => {
    const enabled = (ev.target as HTMLInputElement).checked;
    if (enabled) active.add(n.id);
    else active.delete(n.id);
    $("active").hidden = active.size === 0;
    $("active").textContent = String(active.size);
    record(`${enabled ? "Started" : "Ended"} · ${n.label}`);
  };
  $("stories").append(label);
});
function readout(field: HTMLInputElement) {
  document.querySelector("output[for=" + field.id + "]")!.textContent =
    field.valueAsNumber.toFixed(2) + (field.id === "noise" ? "" : "×");
}
const settings = [input("noise"), input("relax"), input("season-scale")];
function defaults() {
  input("noise").value = String(world.noise);
  input("relax").value = "1";
  input("season-scale").value = "1";
  settings.forEach(readout);
  showTarget();
}
$("defaults").onclick = defaults;
for (const field of settings)
  field.oninput = () => {
    readout(field);
    showTarget();
  };

const titles: Record<string, string> = {
  calendar: "Seasonal calendar",
  ledger: "Economy ledger",
  events: "World events",
  settings: "Model settings",
  help: "How to play",
  log: "Activity log",
  trade: "Player activity",
  restart: "Reset simulation?",
};
function openPanel(id: string) {
  play(false);
  closeTools();
  $("dialog-title").textContent = titles[id];
  for (const section in titles) $(section).hidden = section !== id;
  dialog.dataset.panel = id;
  if (id === "ledger") ledger();
  if (id === "calendar") showCalendar();
  if (id === "trade") target.value = node(selected).pinned ? "" : selected;
  if (id === "log")
    $("records").innerHTML = records.length
      ? `<ol>${records.join("")}</ol>`
      : "<p>Player activity and changes to world events will appear here.</p>";
  dialog.showModal();
  dialog.scrollTop = 0;
}
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-open]")) {
  b.onclick = () => openPanel(b.dataset.open!);
}
$("reset").onclick = () => openPanel("restart");
$("close").onclick = $("cancel").onclick = () => dialog.close();
dialog.onclick = (ev) => {
  if (ev.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
    dialog.close();
};
$("confirm").onclick = () => {
  dialog.close();
  reset();
};
input("delta").oninput = () => input("delta").setCustomValidity("");
$("trade").onsubmit = (ev) => {
  ev.preventDefault();
  const delta = input("delta").valueAsNumber;
  if (!delta) {
    input("delta").setCustomValidity("Choose a nonzero change.");
    input("delta").reportValidity();
    return;
  }
  const id = target.value;
  choose(id);
  step(1, [{ node: id, delta }]);
  const message = `${node(id).name} · ${format(delta)} applied`;
  record(message);
  notify(message);
};
reset();
