import { corridors, stationAssignments, stations } from "./data/corridors.ts";
import { skyrim } from "./data/skyrim.ts";
import { $, icon, node, tone } from "./ui.ts";

type Point = [number, number];
type Stop = [number, number, number, number, ("start" | "end" | "middle")?];
type Diagram = {
  width: number;
  stations: Record<string, Stop>;
  // Additional bends before the named destination on the indicated line.
  bends: Record<string, Point[]>;
  badges: Point[];
};

// Stop coordinates followed by label offsets. The narrow layout has the same
// routes, but different bends so all interchanges fit on a phone.
const wide: Diagram = {
  width: 1000,
  stations: {
    solitude: [300, 94, -17, -6, "end"],
    dragon_bridge: [216, 178, -22, -3, "end"],
    karthwasten: [114, 280, 15, 6],
    markarth: [90, 355, 27, 29],
    soljunds_sinkhole: [212, 444, 0, 31, "middle"],
    falkreath: [343, 512, 0, 36, "middle"],
    morthal: [380, 178, 37, 25],
    stonehills: [450, 108, -14, -16, "end"],
    dawnstar: [560, 108, 0, -23, "middle"],
    winterhold: [736, 108, 0, -23, "middle"],
    windhelm: [850, 248, 20, 6],
    whiterun: [535, 355, 21, -18],
    pelagia_farm: [535, 410, -17, 6, "end"],
    riverwood: [535, 461, -20, 6, "end"],
    helgen: [535, 512, 0, 36, "middle"],
    rorikstead: [343, 355, 0, -20, "middle"],
    kynesgrove: [850, 322, -16, 6, "end"],
    shors_stone: [889, 409, 13, -6],
    riften: [889, 512, 20, 6],
    ivarstead: [675, 461, 10, 29, "middle"],
    darkwater_crossing: [768, 409, 12, -21, "middle"],
  },
  bends: {
    "1:markarth": [[90, 304]],
    "1:soljunds_sinkhole": [
      [90, 385],
      [149, 444],
    ],
    "1:falkreath": [[275, 444]],
    "2:windhelm": [
      [777, 108],
      [850, 181],
    ],
    "3:whiterun": [[380, 200]],
    "4:windhelm": [
      [679, 355],
      [786, 248],
    ],
    "5:shors_stone": [[889, 361]],
    "6:riften": [
      [660, 512],
      [700, 552],
      [849, 552],
    ],
    "7:darkwater_crossing": [[716, 461]],
  },
  badges: [
    [162, 232],
    [648, 108],
    [421, 241],
    [235, 355],
    [889, 458],
    [433, 512],
    [611, 461],
  ],
};
const narrow: Diagram = {
  width: 410,
  stations: {
    solitude: [94, 75, -9, -17, "middle"],
    dragon_bridge: [59, 156, 12, -11],
    karthwasten: [34, 247, 13, 4],
    markarth: [34, 336, 10, -22],
    soljunds_sinkhole: [68, 412, -50, 54],
    falkreath: [133, 512, 0, 27, "middle"],
    morthal: [155, 156, 13, 18],
    stonehills: [184, 107, -11, -10, "end"],
    dawnstar: [222, 69, 0, -15, "middle"],
    winterhold: [313, 69, 0, -15, "middle"],
    windhelm: [334, 205, 0, -17, "middle"],
    whiterun: [217, 336, 12, -16],
    pelagia_farm: [217, 384, -13, 0, "end"],
    riverwood: [217, 454, -13, 4, "end"],
    helgen: [217, 512, 0, 25, "middle"],
    rorikstead: [133, 336, 8, -15, "middle"],
    kynesgrove: [334, 275, 12, -7],
    shors_stone: [374, 379, -12, -14, "end"],
    riften: [374, 512, -14, -6, "end"],
    ivarstead: [289, 454, 0, 21, "middle"],
    darkwater_crossing: [317, 394, -10, 11, "end"],
  },
  bends: {
    "1:dragon_bridge": [[59, 110]],
    "1:karthwasten": [
      [59, 200],
      [34, 225],
    ],
    "1:soljunds_sinkhole": [[34, 378]],
    "1:falkreath": [[133, 477]],
    "2:stonehills": [[155, 136]],
    "2:windhelm": [[334, 90]],
    "3:morthal": [
      [135, 116],
      [135, 136],
    ],
    "3:whiterun": [
      [155, 224],
      [217, 286],
    ],
    "4:windhelm": [
      [250, 336],
      [324, 262],
      [324, 215],
    ],
    "5:shors_stone": [
      [334, 309],
      [374, 349],
    ],
    "6:riften": [
      [252, 512],
      [292, 552],
      [334, 552],
    ],
    "7:darkwater_crossing": [[317, 426]],
    "7:shors_stone": [[332, 379]],
  },
  badges: [
    [59, 184],
    [267, 69],
    [155, 203],
    [88, 336],
    [374, 432],
    [174, 512],
    [255, 454],
  ],
};

function path(points: Point[], r: number) {
  const near = ([x, y]: Point, [a, b]: Point) => {
    const t = Math.min(0.48, r / Math.hypot(x - a, y - b));
    return [x + (a - x) * t, y + (b - y) * t];
  };
  let d = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    d += ` L${near(p, points[i - 1])} Q${p} ${near(p, points[i + 1])}`;
  }
  return d + ` L${points.at(-1)}`;
}

const stationFor = stationAssignments(skyrim);
const linesAt = (stop: string) => corridors.flatMap((c, i) => (c.stops.includes(stop) ? [i] : []));
const badge = (i: number) => `<b class="line-number" style="--route:${corridors[i].color}">${i + 1}</b>`;

function diagram(layout: Diagram, sy: number) {
  const compact = layout === narrow;
  const coast = compact
    ? "M-800 -400H1200V210H427L330 113L290 73L248 115H201L167 81H120L50 151H-800Z"
    : "M-1200 -400H2100V238H940L867 165H795L708 78H617L580 115H506L462 71H421L342 150H303L256 103H187L143 147H-1200Z";
  const background = `<g transform="scale(1 ${sy})"><path class="sea" d="${coast}"/>
    <text class="sea-name" x="${compact ? 305 : 165}" y="${compact ? 20 : 66}">SEA OF GHOSTS</text>
    <path class="pass" d="${compact ? "M171 258l-7 -11 -6 9 -5 -7 -7 9Z" : "M394 270l-11 -16 -7 12 -6 -8 -9 12Z"}"/>
    <text class="landmark" x="${compact ? 174 : 397}" y="${compact ? 273 : 292}" text-anchor="end">Labyrinthian</text></g>`;
  const lines = corridors
    .map((c, i) => {
      const pts = c.stops.flatMap((id) => {
        const [x, y] = layout.stations[id];
        return [...(layout.bends[`${i + 1}:${id}`] || []), [x, y] as Point];
      });
      const d = path(
        pts.map(([x, y]) => [x, y * sy]),
        compact ? 9 : 15,
      );
      return `<g data-line="${i}" style="--route:${c.color}" class="track">
      <path class="hitbox" d="${d}"/><path class="rail" d="${d}"/>
      <g transform="translate(${layout.badges[i][0]} ${layout.badges[i][1] * sy})"><circle r="${compact ? 10 : 14}"/><text>${i + 1}</text></g></g>`;
    })
    .join("");
  const stops = stations
    .map((id) => {
      const [x, y, ox, oy, anchor = "start"] = layout.stations[id];
      const interchange = linesAt(id).length > 1;
      const r = compact ? (interchange ? 7 : 5) : interchange ? 11 : 7;
      return `<g class="station ${node(id).kind}" transform="translate(${x} ${y * sy})" data-stop="${id}" role="button" tabindex="0">
      <circle class="touch" r="${compact ? 15 : 20}"/>
      <circle class="focus" r="${r + (compact ? 4 : 6)}"/>
      <circle class="stop" r="${r}"/>
      <circle class="center" r="${r * 0.55}"/>
      <text x="${ox}" y="${oy}" text-anchor="${anchor}">${id === "darkwater_crossing" && compact ? `Darkwater<tspan x="${ox}" dy="12">Crossing</tspan>` : node(id).name}</text>
      <text class="station-score" x="${ox}" y="${oy + (id === "darkwater_crossing" && compact ? 25 : oy < -7 ? (compact ? -13 : -18) : compact ? 13 : 18)}" text-anchor="${anchor}"></text>
    </g>`;
    })
    .join("");
  return background + lines + stops;
}

export function createMetro(
  select: (id: string) => void,
  showRoutes: (open: boolean) => void,
  dragged: () => boolean,
) {
  const svg = document.querySelector<SVGSVGElement>("#metro-map")!;
  const key = $("line-key"),
    list = $("line-list"),
    info = $("line-info");
  info.onclick = () => showRoutes(true);
  let selected = "whiterun",
    values: Record<string, number> = {};
  let line = -1;
  let layout: Diagram;
  let yScale = 1;
  let listKey = "";
  key.innerHTML = corridors
    .map(
      (c, i) =>
        `<button data-line="${i}" aria-label="${c.name} line" title="${c.name}">${badge(i)}<span>${c.name}</span></button>`,
    )
    .join("");

  function drawList() {
    const station = stationFor.get(selected)!;
    const active = corridors[line];
    const nextKey = active ? `route-${line}-${station === selected ? "" : station}` : selected;
    if (listKey !== nextKey) {
      listKey = nextKey;
      list.scrollTop = 0;
      const via =
        station === selected
          ? ""
          : `<button class="via" data-stop="${station}">${icon("metro")} Nearby stop · ${node(station).name} ${icon("right")}</button>`;
      if (active) {
        list.innerHTML =
          via +
          `<button class="line-head" aria-label="Clear ${active.name} line" data-line="${line}">${badge(line)}${active.name} line <small>Avg. <strong data-average="${line}"></strong></small>${icon("x")}</button>` +
          active.stops
            .map(
              (id) =>
                `<button class="row line-stop" data-stop="${id}" style="--route:${active.color}"><i></i>${node(id).name}<span class="points"></span></button>`,
            )
            .join("");
      } else {
        list.innerHTML =
          via +
          linesAt(station)
            .map((i) => {
              const c = corridors[i];
              const route = `${node(c.stops[0]).name} – ${node(c.stops[c.stops.length - 1]).name}`;
              return `<button class="row" data-line="${i}">${badge(i)}<span class="row-name">${c.name} line<small>${route}</small></span><small>Avg. <strong data-average="${i}"></strong></small>${icon("right")}</button>`;
            })
            .join("") +
          `<p>Choose a line to compare stops. Open Connections for direct economic links.</p>`;
      }
    }
    for (const el of list.querySelectorAll<HTMLElement>("[data-average]")) {
      const stops = corridors[Number(el.dataset.average)].stops;
      const average = stops.reduce((sum, id) => sum + values[id], 0) / stops.length;
      el.textContent = average.toFixed(1);
      el.style.color = tone(average);
    }
    for (const b of list.querySelectorAll<HTMLElement>(".line-stop")) {
      const id = b.dataset.stop!;
      b.classList.toggle("here", id === station);
      const v = values[id];
      b.querySelector(".points")!.textContent = v.toFixed(1);
      b.style.setProperty("--tone", tone(v));
    }
  }
  function paint() {
    const here = stationFor.get(selected);
    for (const el of document.querySelectorAll<HTMLElement>("#line-key button, .track")) {
      const index = Number(el.dataset.line);
      el.classList.toggle("muted", line !== -1 && line !== index);
      if (el.tagName === "BUTTON") el.setAttribute("aria-pressed", String(line === index));
    }
    for (const el of svg.querySelectorAll<SVGGElement>("[data-stop]")) {
      const id = el.dataset.stop!;
      el.classList.toggle("here", here === id);
      el.classList.toggle("muted", line !== -1 && !corridors[line].stops.includes(id));
      const value = values[id].toFixed(1);
      el.setAttribute("aria-label", `${node(id).name}, prosperity ${value}`);
      el.querySelector(".station-score")!.textContent = value;
    }
    info.hidden = line < 0;
    if (line >= 0)
      info.innerHTML = `${corridors[line].name} line · ${corridors[line].stops.length} stops ${icon("right")}`;
    drawList();
  }
  for (const host of [key, list, svg]) {
    host.addEventListener("click", (ev) => {
      if (host === svg && dragged() && (ev as MouseEvent).detail > 0) return;
      const el = (ev.target as Element).closest<HTMLElement>("[data-stop],[data-line]");
      if (!el) return;
      if (el.dataset.stop) {
        select(el.dataset.stop);
      } else {
        const index = Number(el.dataset.line);
        line = index === line ? -1 : index;
        showRoutes(host === list);
        paint();
      }
    });
  }
  svg.onkeydown = (ev) => {
    const id = (ev.target as SVGElement).dataset.stop;
    if (id && (ev.key === "Enter" || ev.key === " ")) {
      ev.preventDefault();
      select(id);
    }
  };
  $("scores").onclick = () => {
    const on = svg.classList.toggle("show-scores");
    $("scores").setAttribute("aria-pressed", String(on));
  };
  return {
    svg,
    resize(width: number, height: number) {
      const next = width / height < 1.05 ? narrow : wide;
      // Tighten vertical spacing in portrait without stretching type or station rings.
      const factor = next === narrow ? Math.max(0.77, Math.min(1, (height * 410) / (width * 600))) : 1;
      if (next !== layout || Math.abs(factor - yScale) > 0.001) {
        yScale = factor;
        layout = next;
        svg.classList.toggle("compact", layout === narrow);
        svg.setAttribute("viewBox", layout === narrow ? `0 0 410 ${600 * yScale}` : "0 34 1000 556");
        svg.innerHTML = diagram(layout, yScale);
        if (values[selected] !== undefined) paint();
      }
    },
    point(id: string, width: number, height: number): Point {
      const [x, y] = layout.stations[stationFor.get(id)!];
      const unit = Math.min(width / layout.width, height / (layout === narrow ? 600 * yScale : 556));
      return [
        width / 2 + (x - layout.width / 2) * unit,
        height / 2 + (y - (layout === narrow ? 300 : 312)) * unit * yScale,
      ];
    },
    render(id: string, current: Record<string, number>) {
      if (id !== selected && line >= 0 && !corridors[line].stops.includes(stationFor.get(id)!)) line = -1;
      selected = id;
      values = current;
      paint();
    },
    clear() {
      line = -1;
      info.hidden = true;
    },
  };
}
