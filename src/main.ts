import "./style.css";
import { tick, createState, tierOf, clamp } from "./core/engine.ts";
import type { EventSpec, NodeSpec } from "./core/types.ts";
import { mulberry32 } from "./core/rng.ts";
import { skyrim, narratives } from "./data/skyrim.ts";

const world = skyrim;
const SEED = 20261228;

const $ = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

let rng = mulberry32(SEED);
let state = createState(world);
let history: Record<string, number[]> = {};
let selected = "whiterun";
const active = new Set<string>();
let noise = world.noise;
let relaxScale = 1;

const RADIUS: Record<string, number> = {
  hold: 7.5,
  capital: 8.5,
  village: 5.2,
  business: 3.6,
  guild: 6.4,
  faction: 6.4,
  bandit: 3.4,
  forsworn: 4.6,
};

const LABELLED = new Set(["hold", "capital", "guild", "faction"]);

function initHistory(): void {
  history = {};
  for (const n of world.nodes) history[n.id] = [state.values[n.id]];
}
initHistory();

function activeNarratives() {
  return narratives.filter((x) => active.has(x.id));
}

function step(days: number, events: EventSpec[] = []): void {
  for (let i = 0; i < days; i += 1) {
    state = tick(world, state, {
      rng,
      events: i === 0 ? events : [],
      narratives: activeNarratives(),
      noise,
      relaxScale,
    });
    for (const n of world.nodes) history[n.id].push(state.values[n.id]);
  }
  refresh();
}

function reset(): void {
  rng = mulberry32(SEED);
  state = createState(world);
  active.clear();
  initHistory();
  for (const box of document.querySelectorAll<HTMLInputElement>("#narratives input")) {
    box.checked = false;
  }
  refresh();
}

// ---------------------------------------------------------------------------
// Panels
// ---------------------------------------------------------------------------

const evNode = $<HTMLSelectElement>("ev-node");
const evDelta = $<HTMLInputElement>("ev-delta");
const evLog = $<HTMLUListElement>("ev-log");
const selName = $<HTMLElement>("sel-name");
const selKind = $<HTMLElement>("sel-kind");
const selValue = $<HTMLElement>("sel-value");
const movers = $<HTMLUListElement>("movers");
const dayLabel = $<HTMLElement>("day");
const tip = $<HTMLDivElement>("tip");

function fillNodeSelect(): void {
  const kinds: Array<NodeSpec["kind"]> = [
    "hold",
    "capital",
    "village",
    "business",
    "guild",
    "faction",
    "bandit",
    "forsworn",
  ];
  for (const kind of kinds) {
    const group = document.createElement("optgroup");
    group.label = kind;
    for (const n of world.nodes.filter((x) => x.kind === kind)) {
      const opt = document.createElement("option");
      opt.value = n.id;
      opt.textContent = n.name;
      group.appendChild(opt);
    }
    evNode.appendChild(group);
  }
  evNode.value = "belethors";
}

function buildNarratives(): void {
  const host = $<HTMLDivElement>("narratives");
  for (const na of narratives) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.addEventListener("change", () => {
      if (box.checked) active.add(na.id);
      else active.delete(na.id);
    });
    const text = document.createElement("span");
    text.textContent = na.label;
    label.append(box, text);
    host.appendChild(label);
  }
}

function updatePanel(): void {
  const n = world.nodes.find((x) => x.id === selected);
  if (!n) return;
  const v = state.values[n.id];
  const t = tierOf(v);
  selName.textContent = n.name;
  selKind.textContent = `${n.kind} · resting ${n.resting}${n.pinned ? " · pinned source" : ""}`;
  selValue.textContent = `${v.toFixed(1)} · ${t.label}`;
  drawChart();
  updateMovers();
  dayLabel.textContent = `Day ${state.day}`;
}

function updateMovers(): void {
  const rows: Array<[string, number]> = [];
  for (const n of world.nodes) {
    const h = history[n.id];
    const past = h[Math.max(0, h.length - 8)];
    rows.push([n.id, h[h.length - 1] - past]);
  }
  rows.sort((a, b) => b[1] - a[1]);
  const top = rows.slice(0, 4);
  const bottom = rows.slice(-4).reverse();
  movers.innerHTML = "";
  for (const [id, delta] of [...top, ...bottom]) {
    const n = world.nodes.find((x) => x.id === id)!;
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = n.name;
    const val = document.createElement("span");
    val.className = delta >= 0 ? "up" : "down";
    val.textContent = `${delta >= 0 ? "+" : "−"}${Math.abs(delta).toFixed(1)}`;
    li.append(name, val);
    li.addEventListener("click", () => {
      selected = id;
      updatePanel();
      draw();
    });
    movers.appendChild(li);
  }
}

function pushLog(text: string): void {
  const li = document.createElement("li");
  li.textContent = text;
  evLog.prepend(li);
  while (evLog.children.length > 12) evLog.lastElementChild?.remove();
}

// ---------------------------------------------------------------------------
// Map
// ---------------------------------------------------------------------------

const map = $<HTMLCanvasElement>("map");
const mctx = map.getContext("2d") as CanvasRenderingContext2D;
let viewW = 0;
let viewH = 0;
let dpr = 1;

function resizeMap(): void {
  const wrap = map.parentElement as HTMLElement;
  dpr = window.devicePixelRatio || 1;
  viewW = wrap.clientWidth;
  viewH = wrap.clientHeight;
  map.width = Math.max(1, Math.round(viewW * dpr));
  map.height = Math.max(1, Math.round(viewH * dpr));
  map.style.width = `${viewW}px`;
  map.style.height = `${viewH}px`;
  draw();
}

function proj(x: number, y: number): [number, number] {
  const pad = 26;
  const size = Math.max(10, Math.min(viewW, viewH) - pad * 2);
  const ox = (viewW - size) / 2;
  const oy = (viewH - size) / 2;
  return [ox + x * size, oy + y * size];
}

function colour(v: number): string {
  const h = 4 + (clamp(v) / 100) * 122;
  return `hsl(${h.toFixed(0)} 64% 47%)`;
}

function draw(): void {
  mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  mctx.clearRect(0, 0, viewW, viewH);
  mctx.fillStyle = "#0d1015";
  mctx.fillRect(0, 0, viewW, viewH);

  // edges
  mctx.lineWidth = 1;
  for (const e of world.edges) {
    const a = world.nodes.find((n) => n.id === e.a)!;
    const b = world.nodes.find((n) => n.id === e.b)!;
    const [x1, y1] = proj(a.x, a.y);
    const [x2, y2] = proj(b.x, b.y);
    if (e.sign === 1) {
      mctx.strokeStyle = "rgba(140,155,180,0.16)";
      mctx.setLineDash([]);
    } else {
      mctx.strokeStyle = "rgba(224,100,90,0.42)";
      mctx.setLineDash([3, 4]);
    }
    mctx.beginPath();
    mctx.moveTo(x1, y1);
    mctx.lineTo(x2, y2);
    mctx.stroke();
  }
  mctx.setLineDash([]);

  // nodes, biggest first so the small ones sit on top
  const order = [...world.nodes].sort(
    (a, b) => (RADIUS[b.kind] ?? 4) - (RADIUS[a.kind] ?? 4),
  );
  for (const n of order) {
    const [x, y] = proj(n.x, n.y);
    const r = RADIUS[n.kind] ?? 4;
    mctx.beginPath();
    mctx.arc(x, y, r, 0, Math.PI * 2);
    mctx.fillStyle = colour(state.values[n.id]);
    mctx.fill();
    mctx.lineWidth = n.id === selected ? 2 : 1;
    mctx.strokeStyle = n.id === selected ? "#ffffff" : "#0a0d12";
    mctx.stroke();
  }

  // labels — each one tries right, left, above, below and is skipped if it would collide
  if (viewW >= 560) {
    mctx.font = "11px ui-sans-serif, system-ui, sans-serif";
    mctx.textBaseline = "middle";
    const placed: Array<[number, number, number, number]> = [];
    const hits = (x: number, y: number, w: number, h: number) =>
      placed.some(([px, py, pw, ph]) => x < px + pw && x + w > px && y < py + ph && y + h > py);
    for (const n of world.nodes) {
      if (!LABELLED.has(n.kind)) continue;
      if (viewW < 760 && n.kind === "hold") continue;
      const [x, y] = proj(n.x, n.y);
      const r = RADIUS[n.kind] ?? 4;
      const text = n.name;
      const tw = mctx.measureText(text).width;
      const th = 12;
      const spots: Array<[number, number]> = [
        [x + r + 4, y - th / 2],
        [x - r - 4 - tw, y - th / 2],
        [x - tw / 2, y - r - 4 - th],
        [x - tw / 2, y + r + 4],
      ];
      let spot: [number, number] | null = null;
      for (const s of spots) {
        if (!hits(s[0], s[1], tw, th)) {
          spot = s;
          break;
        }
      }
      if (!spot) continue;
      placed.push([spot[0], spot[1], tw, th]);
      mctx.fillStyle = n.kind === "hold" ? "rgba(160,172,190,0.75)" : "#cdd6e4";
      mctx.fillText(text, spot[0], spot[1] + th / 2);
    }
  }
}

function nearest(px: number, py: number): NodeSpec | null {
  let best: NodeSpec | null = null;
  let bd = 16;
  for (const n of world.nodes) {
    const [x, y] = proj(n.x, n.y);
    const d = Math.hypot(x - px, y - py);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

map.addEventListener("mousemove", (ev) => {
  const rect = map.getBoundingClientRect();
  const px = ev.clientX - rect.left;
  const py = ev.clientY - rect.top;
  const n = nearest(px, py);
  if (!n) {
    tip.hidden = true;
    return;
  }
  const v = state.values[n.id];
  tip.hidden = false;
  tip.style.left = `${px}px`;
  tip.style.top = `${py}px`;
  tip.innerHTML = `<div class="t-name"></div><div class="t-meta"></div>`;
  (tip.querySelector(".t-name") as HTMLElement).textContent = n.name;
  (tip.querySelector(".t-meta") as HTMLElement).textContent =
    `${n.kind} · ${v.toFixed(1)} · ${tierOf(v).label}`;
});

map.addEventListener("mouseleave", () => {
  tip.hidden = true;
});

map.addEventListener("click", (ev) => {
  const rect = map.getBoundingClientRect();
  const n = nearest(ev.clientX - rect.left, ev.clientY - rect.top);
  if (n) {
    selected = n.id;
    updatePanel();
    draw();
  }
});

// ---------------------------------------------------------------------------
// Chart
// ---------------------------------------------------------------------------

const chart = $<HTMLCanvasElement>("chart");
const cctx = chart.getContext("2d") as CanvasRenderingContext2D;

function drawChart(): void {
  const cdpr = window.devicePixelRatio || 1;
  const w = chart.clientWidth || 280;
  const h = 150;
  chart.width = Math.round(w * cdpr);
  chart.height = Math.round(h * cdpr);
  cctx.setTransform(cdpr, 0, 0, cdpr, 0, 0);
  cctx.clearRect(0, 0, w, h);

  const hist = history[selected] ?? [];
  const windowDays = 120;
  const pts = hist.slice(Math.max(0, hist.length - windowDays));

  cctx.strokeStyle = "#1c2430";
  cctx.lineWidth = 1;
  for (const yv of [0, 25, 50, 75, 100]) {
    const y = h - 8 - (yv / 100) * (h - 16);
    cctx.beginPath();
    cctx.moveTo(0, y);
    cctx.lineTo(w, y);
    cctx.stroke();
  }

  if (pts.length < 2) {
    cctx.fillStyle = "#8794a6";
    cctx.font = "12px ui-sans-serif, system-ui, sans-serif";
    cctx.fillText("history builds as days pass", 8, h / 2);
    return;
  }

  cctx.beginPath();
  pts.forEach((v, i) => {
    const x = (i / (pts.length - 1)) * (w - 2) + 1;
    const y = h - 8 - (clamp(v) / 100) * (h - 16);
    if (i === 0) cctx.moveTo(x, y);
    else cctx.lineTo(x, y);
  });
  cctx.strokeStyle = "#e0a44a";
  cctx.lineWidth = 1.6;
  cctx.stroke();

  cctx.fillStyle = "#8794a6";
  cctx.font = "11px ui-sans-serif, system-ui, sans-serif";
  cctx.fillText(`${pts[0].toFixed(0)} → ${pts[pts.length - 1].toFixed(0)}`, 6, 12);
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

function refresh(): void {
  updatePanel();
  draw();
  dayLabel.textContent = `Day ${state.day}`;
}

document.querySelectorAll<HTMLButtonElement>("button[data-days]").forEach((b) => {
  b.addEventListener("click", () => step(Number(b.dataset.days ?? "1")));
});

$<HTMLButtonElement>("reset").addEventListener("click", reset);

$<HTMLButtonElement>("ev-apply").addEventListener("click", () => {
  const node = evNode.value;
  const delta = Number(evDelta.value);
  if (!Number.isFinite(delta) || delta === 0) return;
  const n = world.nodes.find((x) => x.id === node)!;
  step(1, [{ node, delta }]);
  pushLog(`day ${state.day}: ${n.name} ${delta > 0 ? "+" : ""}${delta}`);
});

const noiseSlider = $<HTMLInputElement>("noise");
const relaxSlider = $<HTMLInputElement>("relax");
noiseSlider.value = String(noise);
relaxSlider.value = String(relaxScale);
noiseSlider.addEventListener("input", () => {
  noise = Number(noiseSlider.value);
});
relaxSlider.addEventListener("input", () => {
  relaxScale = Number(relaxSlider.value);
});

fillNodeSelect();
buildNarratives();
refresh();
resizeMap();
new ResizeObserver(() => resizeMap()).observe(map.parentElement as HTMLElement);
window.addEventListener("resize", () => resizeMap());
