import { skyrim } from "./data/skyrim.ts";
import { clamp, tierOf, TIERS } from "./core/engine.ts";
import { $, emblem, node, region, title, tone } from "./ui.ts";
import { createMetro } from "./metro.ts";

type Point = [number, number];
const locations = skyrim.nodes.filter((n) => n.kind === "capital" || n.kind === "village");
// Layout coordinates on the illustrated terrain. Spread out neighboring shops for hit targets.
const positions: Record<string, Point> = {
  solitude: [19, 22],
  morthal: [34, 32],
  dawnstar: [49, 19],
  winterhold: [71, 21],
  windhelm: [82, 41],
  whiterun: [49, 49],
  markarth: [12, 54],
  falkreath: [37, 77],
  riften: [80, 75],
  dragon_bridge: [20, 36],
  stonehills: [40, 25],
  kynesgrove: [83, 54],
  darkwater_crossing: [70, 51],
  riverwood: [45, 63],
  rorikstead: [30, 49],
  helgen: [51, 77],
  karthwasten: [12, 42],
  soljunds_sinkhole: [22, 63],
  ivarstead: [64, 66],
  shors_stone: [87, 64],
  hold_haafingar: [25, 17],
  hold_hjaalmarch: [32, 24],
  hold_pale: [54, 13],
  hold_whiterun: [48, 38],
  hold_falkreath: [31, 84],
  hold_winterhold: [76, 14],
  hold_eastmarch: [88, 34],
  hold_rift: [86, 81],
  hold_reach: [6, 47],
  belethors: [45, 49],
  warmaidens: [52, 54],
  honningbrew: [56, 47],
  companions: [52, 43],
  pelagia_farm: [41, 54],
  battleborn_farm: [47, 56],
  chillfurrow_farm: [59, 55],
  riverwood_mill: [49, 67],
  riverwood_trader: [41, 66],
  cowflop_farm: [34, 54],
  angelines: [15, 19],
  bits_and_pieces: [20, 16],
  solitude_sawmill: [15, 27],
  katlas_farm: [23, 28],
  east_empire_warehouse: [24, 22],
  thalmor: [10, 15],
  imperial_legion: [14, 34],
  east_empire: [29, 26],
  rockwallow_mine: [41, 19],
  iron_breaker_mine: [46, 13],
  quicksilver_mine: [54, 23],
  college: [68, 15],
  frozen_hearth: [75, 25],
  brandy_mug_farm: [82, 34],
  hlaalu_farm: [77, 38],
  hollyfrost_farm: [77, 46],
  windhelm_docks: [87, 41],
  stormcloaks: [88, 48],
  falkreath_lumber_mill: [33, 73],
  corpselight_farm: [41, 81],
  cidhna_mine: [8, 60],
  sanuarach_mine: [16, 44],
  blackbriar_meadery: [84, 71],
  snow_shod_farm: [75, 80],
  redbelly_mine: [91, 60],
  thieves_guild: [76, 70],
  dark_brotherhood: [45, 76],
  khajiit_caravans: [55, 62],
  bandits_haafingar: [31, 14],
  bandits_hjaalmarch: [38, 40],
  bandits_pale: [59, 19],
  bandits_winterhold: [82, 17],
  bandits_eastmarch: [94, 44],
  bandits_whiterun: [60, 40],
  bandits_falkreath: [37, 87],
  bandits_reach: [5, 68],
  bandits_rift: [73, 86],
  forsworn: [18, 55],
};

// At province scale a capital also represents its hold's routes.
const centers = new Map(
  locations.filter((n) => n.kind === "capital").map((n) => [region(n).hold.id, n.id]),
);
const overview = skyrim.edges
  .filter(
    (e) =>
      (centers.has(e.a) && (centers.has(e.b) || node(e.b).kind === "village")) ||
      (centers.has(e.b) && node(e.a).kind === "village"),
  )
  .map((e) => ({ ...e, a: centers.get(e.a) ?? e.a, b: centers.get(e.b) ?? e.b }));

const keep = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
 <path d="M8.5 12V6L12 1l3.5 5v6H18V9h-1V5h1.6v1.6h1.3V5h1.6v1.6h1.2V5H24v4h-1v12h-8v-4a3 3 0 0 0-6 0v4H1V9H0V5h1.4v1.6h1.2V5h1.6v1.6h1.3V5H7v4H6v3zM11 7v3h2V7z" fill-rule="evenodd"/></svg>`;

export function createMap(select: (id: string) => void, showRoutes: (open: boolean) => void) {
  const view = $("viewport"),
    land = $("land"),
    markers = $("markers"),
    tip = $("tip");
  const routes = document.getElementById("routes")!;
  const links = $<HTMLInputElement>("links"),
    labels = $<HTMLInputElement>("labels");
  const detail = $<HTMLInputElement>("detail");
  const metro = createMetro(select, showRoutes, () => moved);
  let schematic = false;
  const atlasLayers = [land, markers, routes];
  const layers = () => (schematic ? [metro.svg] : atlasLayers);
  let scale = 1,
    dx = 0,
    dy = 0,
    width = 0,
    height = 0;
  let selected = "",
    values: Record<string, number> = {};
  const detailScale = () => Math.min(5, Math.max(1.75, 1280 / view.clientWidth, 950 / view.clientHeight));
  const buttons = new Map<string, HTMLButtonElement>();
  for (const n of skyrim.nodes) {
    const b = document.createElement("button");
    b.className = `pin ${n.kind}`;
    b.dataset.id = n.id;
    // Search and the ledger provide keyboard navigation without 77 tab stops.
    b.tabIndex = -1;
    const glyph = n.kind === "capital" ? keep : n.kind === "village" ? "" : emblem(n);
    b.innerHTML = `<span>${glyph}</span><strong>${n.name}</strong>`;
    b.onpointerenter = (ev) => {
      if (ev.pointerType === "touch" || pointers.size) return;
      const v = values[n.id];
      tip.innerHTML = `<b>${n.name}</b>${title(n.kind)} · ${v.toFixed(1)} · ${tierOf(v).label}`;
      tip.hidden = false;
      tip.style.left = `${clamp(dx + b.offsetLeft - tip.offsetWidth / 2, 6, view.clientWidth - tip.offsetWidth - 6)}px`;
      const y = dy + b.offsetTop;
      tip.style.top = `${y < 100 ? y + 28 : y - tip.offsetHeight - 30}px`;
    };
    b.onpointerleave = () => (tip.hidden = true);
    b.onclick = () => {
      if (!moved) select(n.id);
    };
    buttons.set(n.id, b);
    markers.append(b);
  }
  $("legend").innerHTML = TIERS.map(
    (t, i) =>
      `<span title="${i ? "Over " + TIERS[i - 1].max : "0"} to ${t.max}"><i style="color:var(--${t.key})"></i>${title(t.label)}</span>`,
  ).join("");

  function point(id: string): Point {
    const [x, y] = positions[id] ?? [node(id).x * 100, node(id).y * 100];
    return [(width * x) / 100, (height * y) / 100];
  }
  function position() {
    dx = clamp(dx, view.clientWidth - width, 0);
    dy = clamp(dy, view.clientHeight - height, 0);
    const transform = `translate(${dx}px,${dy}px)`;
    for (const el of layers()) el.style.transform = transform;
    tip.hidden = true;
  }
  // Place the selected label first. Keep labels clear of every visible hit target,
  // even when a long business name sits right beside a capital.
  function placeLabels() {
    if (!labels.checked) return;
    type Box = [number, number, number, number];
    const occupied: Box[] = [];
    const candidates = [];
    for (const [id, b] of buttons) {
      if (b.hidden) continue;
      const [x, y] = point(id);
      const r = b.querySelector("span")!.offsetWidth / 2 + (id === selected ? 9 : 3);
      occupied.push([x - r, y - r, x + r, y + r]);
      const label = b.querySelector("strong")!;
      if (!label.hidden) {
        const rank = id === selected ? 0 : node(id).kind === "capital" ? 1 : 2;
        candidates.push({ label, rank, x, y, r, w: label.offsetWidth, h: label.offsetHeight });
      }
    }
    for (const { label, rank, x, y, r, w, h } of candidates.sort((a, b) => a.rank - b.rank)) {
      const gap = r + 5;
      const options = [
        [0, gap],
        [0, -gap - h],
        [gap + w / 2, -h / 2],
        [-gap - w / 2, -h / 2],
      ];
      const spot = options.find(([ox, oy]) => {
        const left = x + ox - w / 2,
          top = y + oy;
        return (
          left >= 0 &&
          left + w <= width &&
          top >= 0 &&
          top + h <= height &&
          !occupied.some(
            ([a, b, c, d]) => left < c + 3 && left + w > a - 3 && top < d + 2 && top + h > b - 2,
          )
        );
      });
      if (!spot && rank !== 0) {
        label.hidden = true;
        continue;
      }
      const [ox, oy] = spot ?? options[0];
      label.style.left = `calc(50% + ${ox}px)`;
      label.style.top = `calc(50% + ${oy}px)`;
      occupied.push([x + ox - w / 2, y + oy, x + ox + w / 2, y + oy + h]);
    }
  }
  function layout() {
    width = view.clientWidth * scale;
    height = Math.max(view.clientHeight, schematic ? 0 : 400) * scale;
    for (const el of layers()) {
      el.style.width = `${width}px`;
      el.style.height = `${height}px`;
    }
    if (schematic) metro.resize(width, height);
    else drawAtlas();
    $<HTMLButtonElement>("plus").disabled = scale >= 5;
    $<HTMLButtonElement>("minus").disabled = scale <= 1;
    position();
  }
  function drawAtlas() {
    const detailed = scale >= detailScale();
    detail.checked = detailed;
    const small = width < 850 || height < 560;
    for (const n of skyrim.nodes) {
      const b = buttons.get(n.id)!;
      const major = n.kind === "capital",
        village = n.kind === "village";
      const chosen = n.id === selected;
      b.hidden = !(detailed || major || village || chosen);
      if (b.hidden) continue;
      const [x, y] = point(n.id);
      b.style.left = x + "px";
      b.style.top = y + "px";
      b.classList.toggle("selected", chosen);
      b.querySelector("strong")!.hidden =
        !labels.checked || !(chosen || major || (village && !small) || (width > 3200 && height > 2000));
    }
    placeLabels();
    routes.innerHTML = !links.checked
      ? ""
      : (detailed ? skyrim.edges : overview)
          .map((e) => {
            const [x, y] = point(e.a),
              [u, v] = point(e.b);
            const bend = detailed ? 0.035 : 0.09;
            const path = `M${x},${y} Q${(x + u) / 2 + (y - v) * bend},${(y + v) / 2 + (u - x) * bend} ${u},${v}`;
            const type = e.sign === -1 ? "hostile" : e.a === selected || e.b === selected ? "lit" : "";
            return `<path class="${type}" d="${path}"/>`;
          })
          .join("");
  }
  function center(id: string) {
    const [x, y] = schematic ? metro.point(id, width, height) : point(id);
    dx = view.clientWidth / 2 - x;
    dy = view.clientHeight / 2 - y;
    position();
  }
  function fit() {
    scale = 1;
    layout();
    center("whiterun");
  }
  function zoom(next: number, x = view.clientWidth / 2, y = view.clientHeight / 2) {
    const old = scale;
    scale = clamp(next, 1, 5);
    dx = x - ((x - dx) * scale) / old;
    dy = y - ((y - dy) * scale) / old;
    layout();
  }
  $("plus").onclick = () => zoom(scale * 1.45);
  $("minus").onclick = () => zoom(scale / 1.45);
  $("fit").onclick = fit;
  for (const field of [links, labels]) field.onchange = layout;
  detail.onchange = () => {
    scale = detail.checked ? detailScale() : 1;
    layout();
    center(selected);
  };
  view.onwheel = (ev) => {
    ev.preventDefault();
    const box = view.getBoundingClientRect();
    zoom(
      scale * Math.exp(-clamp(ev.deltaY, -200, 200) * 0.002),
      ev.clientX - box.left,
      ev.clientY - box.top,
    );
  };
  const pointers = new Map<number, Point>();
  let moved = false,
    start: Point;
  function distance() {
    const [a, b] = pointers.values();
    return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  view.onpointerdown = (ev) => {
    if (ev.button !== 0 || pointers.size >= 2) return;
    start = [ev.clientX, ev.clientY];
    pointers.set(ev.pointerId, start);
    moved = pointers.size > 1;
    (ev.target as Element).setPointerCapture(ev.pointerId);
  };
  view.onpointermove = (ev) => {
    const prev = pointers.get(ev.pointerId);
    if (!prev) return;
    const x = ev.clientX,
      y = ev.clientY;
    if (!moved && Math.hypot(start[0] - x, start[1] - y) < 5) return;
    moved = true;
    const before = pointers.size === 2 ? distance() : 0;
    pointers.set(ev.pointerId, [x, y]);
    if (before) {
      const box = view.getBoundingClientRect();
      const [a, b] = pointers.values();
      zoom((scale * distance()) / before, (a[0] + b[0]) / 2 - box.left, (a[1] + b[1]) / 2 - box.top);
    } else {
      dx += x - prev[0];
      dy += y - prev[1];
      position();
    }
  };
  view.onpointerup = view.onpointercancel = (ev) => {
    pointers.delete(ev.pointerId);
  };
  new ResizeObserver(() => {
    layout();
    if (scale === 1) center(selected || "whiterun");
  }).observe(view);
  document.fonts.ready.then(layout);
  return {
    fit,
    clearLine: metro.clear,
    switchView(useMetro: boolean) {
      schematic = useMetro;
      document.documentElement.classList.toggle("metro", schematic);
      for (const el of atlasLayers) el.toggleAttribute("hidden", schematic);
      metro.svg.toggleAttribute("hidden", !schematic);
      $("line-key").hidden = $("scores").hidden = !schematic;
      metro.clear();
      fit();
    },
    render(id: string, current: Record<string, number>, focus = false) {
      values = current;
      if (schematic) {
        selected = id;
        metro.render(id, current);
        if (focus) center(id);
        return;
      }
      for (const [key, b] of buttons) {
        b.style.setProperty("--tone", tone(values[key]));
        b.setAttribute("aria-label", `${node(key).name}, ${values[key].toFixed(1)}`);
      }
      tip.hidden = true;
      const changed = id !== selected;
      selected = id;
      if (focus && !locations.some((n) => n.id === id)) scale = Math.max(2.2, detailScale(), scale);
      if (changed || focus) layout();
      if (focus) center(id);
    },
  };
}
