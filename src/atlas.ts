import { mapGraph } from "./data/skyrim.ts";
import { clamp, tierOf, TIERS } from "./core/engine.ts";
import { $, emblem, node, region, title, tone } from "./ui.ts";
import { createRoutes, interchange, isStop, projectMetro } from "./metro.ts";

type Point = [number, number];
// Percentages of the terrain crop in docs/artwork.md. Spread out nearby shops for hit targets.
const positions: Record<string, Point> = {
  solitude: [33.8, 21.1],
  morthal: [39.6, 32.6],
  dawnstar: [55, 20.6],
  winterhold: [72.4, 21.6],
  windhelm: [78.2, 42],
  whiterun: [52.6, 55],
  markarth: [9.6, 51.2],
  falkreath: [41.5, 79],
  riften: [86.7, 82.1],
  dragon_bridge: [25.5, 27.7],
  stonehills: [46.6, 33.3],
  kynesgrove: [78.1, 49.3],
  darkwater_crossing: [74.9, 63.1],
  riverwood: [53.1, 66.4],
  rorikstead: [29.5, 50.7],
  helgen: [52.3, 76.9],
  karthwasten: [18.7, 41.1],
  soljunds_sinkhole: [22.1, 50.9],
  ivarstead: [65.1, 72.3],
  shors_stone: [84.3, 71.2],
  hold_haafingar: [40, 16],
  hold_hjaalmarch: [43, 26],
  hold_pale: [61, 17],
  hold_whiterun: [49, 44],
  hold_falkreath: [35, 83],
  hold_winterhold: [78, 17],
  hold_eastmarch: [82, 35],
  hold_rift: [91, 76],
  hold_reach: [10, 42],
  belethors: [48, 54],
  whiterun_market: [52, 49],
  warmaidens: [49, 60],
  honningbrew: [57, 61],
  companions: [57, 50],
  pelagia_farm: [41, 61],
  battleborn_farm: [62, 53],
  chillfurrow_farm: [61, 59],
  riverwood_mill: [57, 70],
  riverwood_trader: [49, 68],
  cowflop_farm: [33, 55],
  angelines: [30, 17],
  bits_and_pieces: [35, 15],
  solitude_sawmill: [30, 27],
  katlas_farm: [26, 22],
  east_empire_warehouse: [34, 28],
  solitude_docks: [37, 27],
  dragon_bridge_mill: [24, 33],
  thalmor: [25, 16],
  imperial_legion: [20, 24],
  east_empire: [39, 23],
  morthal_mill: [36, 32],
  thaumaturgists_hut: [41, 38],
  rockwallow_mine: [48, 27],
  dawnstar_fishing: [55, 15],
  iron_breaker_mine: [51, 16],
  quicksilver_mine: [59, 25],
  college: [74, 15],
  frozen_hearth: [70, 27],
  birnas: [75, 27],
  brandy_mug_farm: [83, 48],
  hlaalu_farm: [86, 43],
  hollyfrost_farm: [89, 38],
  windhelm_docks: [82, 41],
  steamscorch_mine: [75, 52],
  goldenrock_mine: [72, 59],
  stormcloaks: [74, 37],
  falkreath_lumber_mill: [39, 73],
  corpselight_farm: [45, 84],
  cidhna_mine: [6, 56],
  arnleif_and_sons: [14, 48],
  sanuarach_mine: [15, 37],
  blackbriar_meadery: [82, 82],
  goldenglow_farm: [77, 81],
  riften_fishery: [85, 77],
  ivarstead_mill: [64, 67],
  snow_shod_farm: [84, 89],
  redbelly_mine: [88, 67],
  thieves_guild: [81, 76],
  dark_brotherhood: [36, 77],
  khajiit_caravans: [42, 50],
  bandits_haafingar: [18, 17],
  bandits_hjaalmarch: [35, 38],
  bandits_pale: [59, 34],
  bandits_winterhold: [82, 24],
  bandits_eastmarch: [89, 50],
  bandits_whiterun: [65, 47],
  bandits_falkreath: [49, 89],
  bandits_reach: [12, 62],
  bandits_rift: [73, 86],
  forsworn: [16, 54],
};

// At province scale a capital also represents its hold's routes.
const centers = new Map(
  mapGraph.nodes.filter((n) => n.kind === "capital").map((n) => [region(n).hold.id, n.id]),
);
const overview = mapGraph.edges
  .filter(
    (e) =>
      (centers.has(e.a) && (centers.has(e.b) || node(e.b).kind === "village")) ||
      (centers.has(e.b) && node(e.a).kind === "village"),
  )
  .map((e) => ({ ...e, a: centers.get(e.a) ?? e.a, b: centers.get(e.b) ?? e.b }));

const keep = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
 <path d="M8.5 12V6L12 1l3.5 5v6H18V9h-1V5h1.6v1.6h1.3V5h1.6v1.6h1.2V5H24v4h-1v12h-8v-4a3 3 0 0 0-6 0v4H1V9H0V5h1.4v1.6h1.2V5h1.6v1.6h1.3V5H7v4H6v3zM11 7v3h2V7z" fill-rule="evenodd"/></svg>`;

export function createMap(
  select: (id: string, focus?: boolean) => void,
  showRoutes: (open: boolean) => void,
) {
  const view = $("viewport"),
    land = $("land"),
    markers = $("markers"),
    tip = $("tip");
  const routes = document.getElementById("routes")!;
  const links = $<HTMLInputElement>("links"),
    labels = $<HTMLInputElement>("labels");
  const detail = $<HTMLInputElement>("detail");
  const travel = $<HTMLInputElement>("travel");
  const lines = createRoutes(
    (id) => select(id, true),
    showRoutes,
    () => moved,
  );
  const layers = [land, lines.svg, routes, markers];
  let projection: ReturnType<typeof projectMetro> | undefined;
  let scores = false;
  let scale = 1,
    dx = 0,
    dy = 0,
    width = 0,
    height = 0;
  let selected = "",
    values: Record<string, number> = {};
  // Both styles enter detail at the same zoom, regardless of toolbar position.
  const detailScale = () => {
    const available = $("atlas").clientHeight - $("map-key").offsetHeight;
    return Math.min(5, Math.max(1.75, 1280 / view.clientWidth, 950 / available));
  };
  const buttons = new Map<string, HTMLButtonElement>();
  for (const n of mapGraph.nodes) {
    const b = document.createElement("button");
    b.className = `pin ${n.kind}`;
    b.dataset.id = n.id;
    // Tab through stops. Search and the ledger reach all individual economies.
    if (isStop(n.id)) {
      b.dataset.stop = n.id;
      b.classList.add("station");
      b.classList.toggle("interchange", interchange(n.id));
    } else b.tabIndex = -1;
    const glyph = n.kind === "capital" ? keep : n.kind === "village" ? "" : emblem(n);
    b.innerHTML = `<span class="stop">${glyph}</span><strong><b>${n.name}</b><small class="station-score"></small></strong>`;
    b.onpointerenter = (ev) => {
      if (ev.pointerType === "touch" || pointers.size) return;
      const v = values[n.id];
      tip.innerHTML = `<b>${n.name}</b>${title(n.kind)} · ${v.toFixed(1)} · ${tierOf(v).label}`;
      tip.hidden = false;
      tip.style.left = `${clamp(dx + b.offsetLeft - tip.offsetWidth / 2, 6, view.clientWidth - tip.offsetWidth - 6)}px`;
      const y = view.offsetTop + dy + b.offsetTop;
      tip.style.top = `${y < 100 ? y + 28 : y - tip.offsetHeight - 30}px`;
    };
    b.onpointerleave = () => (tip.hidden = true);
    b.onclick = (ev) => {
      if (!moved || ev.detail === 0) select(n.id);
    };
    buttons.set(n.id, b);
    markers.append(b);
  }
  $("legend").innerHTML = TIERS.map(
    (t, i) =>
      `<span title="${i ? "Over " + TIERS[i - 1].max : "0"} to ${t.max}"><i style="color:var(--${t.key})"></i>${title(t.label)}</span>`,
  ).join("");

  function point(id: string): Point {
    if (projection) return projection.point(id);
    const [x, y] = positions[id] ?? [node(id).x * 100, node(id).y * 100];
    return [(width * x) / 100, (height * y) / 100];
  }
  function position() {
    dx = clamp(dx, view.clientWidth - width, 0);
    dy = clamp(dy, view.clientHeight - height, 0);
    const transform = `translate(${dx}px,${dy}px)`;
    for (const el of layers) el.style.transform = transform;
    tip.hidden = true;
  }
  // Place the selected label first. Keep labels clear of every visible hit target,
  // even when a long business name sits right beside a capital.
  function placeLabels() {
    if (!labels.checked && !scores) return;
    type Box = [number, number, number, number];
    const occupied: Box[] = [];
    if (projection && travel.checked) {
      for (const p of projection.layout.badges) {
        const [x, y] = projection.project(p);
        const r = projection.compact ? 10 : 13;
        occupied.push([x - r, y - r, x + r, y + r]);
      }
    }
    if (!projection && scale === 1) {
      // The northern coast sits just below the search bar on short screens.
      for (const tool of document.querySelectorAll<HTMLElement>(".map-tools, .zoom")) {
        const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = tool;
        occupied.push([x, y, x + w, y + h]);
      }
    }
    const candidates = [];
    for (const [id, b] of buttons) {
      if (b.hidden) continue;
      const [x, y] = point(id);
      const halo = id === selected ? (projection ? 5 : 7) : 1;
      const r = b.querySelector("span")!.offsetWidth / 2 + halo;
      occupied.push([x - r, y - r, x + r, y + r]);
      const label = b.querySelector("strong")!;
      if (!label.hidden) {
        const rank = id === selected ? 0 : node(id).kind === "capital" ? 1 : isStop(id) ? 2 : 3;
        const score = label.querySelector("small")!;
        candidates.push({
          id,
          label,
          rank,
          x,
          y,
          r,
          w: label.offsetWidth,
          h: label.offsetHeight,
          scoreW: score.offsetWidth,
          scoreH: score.offsetHeight,
        });
      }
    }
    for (const candidate of candidates.sort((a, b) => a.rank - b.rank)) {
      const { id, label, rank, x, y, r } = candidate;
      const gap = r + (projection || width < 550 ? 3.5 : 5);
      function findSpot(w: number, h: number) {
        const options: Point[] = [];
        if (projection && isStop(id)) options.push(projection.labelOffset(id, w, h, gap));
        for (const d of [gap, gap + 7]) {
          options.push([0, d], [0, -d - h]);
          for (const offset of [-h / 2, -h, 0]) {
            options.push([d + w / 2, offset], [-d - w / 2, offset]);
          }
          for (const offset of [w / 3, -w / 3, w / 2, -w / 2]) {
            options.push([offset, d], [offset, -d - h]);
          }
        }
        for (const p of options) p[0] = clamp(x + p[0], w / 2 + 2, width - w / 2 - 2) - x;
        return options.find(([ox, oy]) => {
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
      }
      let { w, h } = candidate;
      let spot = findSpot(w, h);
      // A score on its own can still fit between two nearby markers.
      if (!spot && rank !== 0 && scores && labels.checked) {
        w = candidate.scoreW;
        h = candidate.scoreH;
        spot = findSpot(w, h);
        label.classList.add("score-only");
      }
      if (!spot && rank !== 0) {
        label.hidden = true;
        continue;
      }
      const [ox, oy] = spot ?? [clamp(x, w / 2, width - w / 2) - x, y > height / 2 ? -gap - h : gap];
      label.style.left = `calc(50% + ${ox}px)`;
      label.style.top = `calc(50% + ${oy}px)`;
      occupied.push([x + ox - w / 2, y + oy, x + ox + w / 2, y + oy + h]);
    }
  }
  function layout() {
    width = view.clientWidth * scale;
    height = view.clientHeight * scale;
    if (!width || !height) return;
    projection = land.hidden ? projectMetro(width, height, view.clientWidth) : undefined;
    for (const el of layers) {
      el.style.width = `${width}px`;
      el.style.height = `${height}px`;
    }
    lines.draw(point, projection);
    drawAtlas();
    $<HTMLButtonElement>("plus").disabled = scale >= 5;
    $<HTMLButtonElement>("minus").disabled = scale <= 1;
    position();
  }
  function drawAtlas() {
    const detailed = scale >= detailScale();
    detail.checked = detailed;
    view.classList.toggle("detailed", detailed);
    view.classList.toggle("compact", !!projection?.compact);
    view.classList.toggle("tight", !!projection && projection.unit < (projection.compact ? 0.85 : 0.8));
    view.classList.toggle("no-labels", !labels.checked);
    view.classList.toggle("show-scores", scores);
    for (const n of mapGraph.nodes) {
      const b = buttons.get(n.id)!;
      const chosen = n.id === selected;
      b.hidden = !(detailed || isStop(n.id) || chosen);
      if (b.hidden) continue;
      const [x, y] = point(n.id);
      b.style.left = x + "px";
      b.style.top = y + "px";
      b.classList.toggle("selected", chosen);
      const label = b.querySelector("strong")!;
      label.hidden = !labels.checked && !scores;
      label.classList.remove("score-only");
    }
    placeLabels();
    routes.innerHTML = !links.checked
      ? ""
      : (detailed ? mapGraph.edges : overview)
          .map((e) => {
            const [x, y] = point(e.a),
              [u, v] = point(e.b);
            const bend = detailed ? 0.035 : projection ? 0.16 : 0.09;
            const path = `M${x},${y} Q${(x + u) / 2 + (y - v) * bend},${(y + v) / 2 + (u - x) * bend} ${u},${v}`;
            const type = e.sign === -1 ? "hostile" : e.a === selected || e.b === selected ? "lit" : "";
            return `<path class="${type}" d="${path}"/>`;
          })
          .join("");
  }
  function center(id: string) {
    const [x, y] = point(id);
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
  travel.onchange = () => {
    if (!travel.checked) lines.clear();
    layout();
  };
  $("scores").onclick = () => {
    scores = !scores;
    $("scores").setAttribute("aria-pressed", String(scores));
    layout();
  };
  detail.onchange = () => {
    scale = detail.checked ? detailScale() : 1;
    layout();
    center(selected);
  };
  view.onwheel = (ev) => {
    ev.preventDefault();
    const box = view.getBoundingClientRect();
    zoom(scale * Math.exp(-clamp(ev.deltaY, -200, 200) * 0.002), ev.clientX - box.left, ev.clientY - box.top);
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
    // The rail paths are redrawn during a pinch. Keep both pointers on the
    // viewport for the rest of this gesture, even if it started on a path.
    if (pointers.size === 2) {
      for (const id of pointers.keys()) view.setPointerCapture(id);
    }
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
    clearLine: lines.clear,
    switchView(useMetro: boolean) {
      // Keep a panned map anchored to the same economy across projections.
      let anchor = selected,
        nearest = Infinity;
      for (const [id, button] of buttons) {
        if (button.hidden) continue;
        const [x, y] = point(id);
        const distance = Math.hypot(dx + x - view.clientWidth / 2, dy + y - view.clientHeight / 2);
        if (distance < nearest) {
          anchor = id;
          nearest = distance;
        }
      }
      const [x, y] = point(anchor);
      const u = (x + dx) / view.clientWidth,
        v = (y + dy) / view.clientHeight;
      document.documentElement.classList.toggle("metro", useMetro);
      land.hidden = useMetro;
      layout();
      const [a, b] = point(anchor);
      dx = u * view.clientWidth - a;
      dy = v * view.clientHeight - b;
      position();
    },
    render(id: string, current: Record<string, number>, focus = false) {
      values = current;
      lines.render(id, current);
      for (const [key, b] of buttons) {
        const value = values[key].toFixed(1);
        b.style.setProperty("--tone", tone(values[key]));
        b.setAttribute("aria-label", `${node(key).name}, prosperity ${value}`);
        b.querySelector(".station-score")!.textContent = value;
      }
      tip.hidden = true;
      const changed = id !== selected;
      selected = id;
      if (focus && !isStop(id)) scale = Math.max(2.2, detailScale(), scale);
      if (changed || focus) layout();
      if (focus) center(id);
    },
  };
}
