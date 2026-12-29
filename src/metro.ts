import { corridors, stationAssignments, stations } from "./data/corridors.ts";
import { wide, narrow, type Point } from "./data/metro-layout.ts";
import { skyrim } from "./data/skyrim.ts";
import { $, icon, node, tone } from "./ui.ts";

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

// Both kinds of lines, the markers and the labels share a projection.
export function projectMetro(width: number, height: number, viewportWidth: number) {
  const compact = width / height < (viewportWidth < 550 ? 1.4 : 1.05);
  const layout = compact ? narrow : wide;
  const sy = compact ? Math.max(0.64, Math.min(1, (height * 410) / (width * 600))) : 1;
  const unit = Math.min(width / layout.width, height / (compact ? 600 * sy : 556));
  const left = (width - layout.width * unit) / 2;
  const top = height / 2 - (compact ? 300 : 312) * unit * sy;
  const project = ([x, y]: Point): Point => [left + x * unit, top + y * sy * unit];
  function point(id: string) {
    const [x, y] = layout.markers[id];
    return project([x, y]);
  }
  function labelOffset(id: string, w: number, h: number, gap: number): Point {
    const [, , ox, oy, anchor = "start"] = layout.markers[id];
    const size = Math.min(1.25, Math.max(0.88, unit));
    const x =
      anchor === "middle"
        ? ox * size
        : (anchor === "end" ? -1 : 1) * (w / 2 + Math.max(gap, Math.abs(ox) * size));
    const y = oy < -7 ? -h - Math.max(gap, -oy * size - 4) : oy > 7 ? Math.max(gap, oy * size - 15) : -h / 2;
    return [x, y];
  }
  const coast = compact
    ? "M-800 -400H1200V210H427L330 113L290 73L248 115H201L167 81H120L50 151H-800Z"
    : "M-1200 -400H2100V238H940L867 165H795L708 78H617L580 115H506L462 71H421L342 150H303L256 103H187L143 147H-1200Z";
  const background = `<g transform="translate(${left} ${top}) scale(${unit} ${sy * unit})"><path class="sea" d="${coast}"/>
    <text class="sea-name" x="${compact ? 305 : 165}" y="${compact ? 20 : 66}">SEA OF GHOSTS</text>
    <path class="pass" d="${compact ? "M171 258l-7 -11 -6 9 -5 -7 -7 9Z" : "M394 270l-11 -16 -7 12 -6 -8 -9 12Z"}"/>
    <text class="landmark" x="${compact ? 174 : 397}" y="${compact ? 273 : 292}" text-anchor="end">Labyrinthian</text></g>`;

  return { compact, layout, point, project, labelOffset, background, unit };
}

type Projection = ReturnType<typeof projectMetro>;

// Solid travel lines are independent of the simulated trade and predation links.
function tracks(point: (id: string) => Point, projection?: Projection) {
  return corridors
    .map((c, i) => {
      const pts = c.stops.flatMap((id) => {
        const bends = projection?.layout.bends[`${i + 1}:${id}`];
        return projection && bends ? [...bends.map(projection.project), point(id)] : [point(id)];
      });
      const d = path(pts, projection?.compact ? 9 : 15);
      const marker = projection
        ? `<g transform="translate(${projection.project(projection.layout.badges[i])})"><circle r="${projection.compact ? 9 : 12}"/><text>${i + 1}</text></g>`
        : "";
      return `<g data-line="${i}" style="--route:${c.color}" class="track">
      <path class="hitbox" d="${d}"/><path class="rail" d="${d}"/>${marker}</g>`;
    })
    .join("");
}

export function createRoutes(
  select: (id: string) => void,
  showRoutes: (open: boolean) => void,
  dragged: () => boolean,
) {
  const svg = document.querySelector<SVGSVGElement>("#metro-map")!;
  const key = $("line-key"),
    list = $("line-list"),
    info = $("line-info"),
    travel = $<HTMLInputElement>("travel");
  info.onclick = () => showRoutes(true);
  let selected = "whiterun",
    values: Record<string, number> = {};
  let line = -1;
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

  function highlight() {
    const active = corridors[line];
    for (const el of document.querySelectorAll<HTMLElement>("#line-key button, .track")) {
      const index = Number(el.dataset.line);
      el.classList.toggle("muted", !!active && line !== index);
      if (el.tagName === "BUTTON") el.setAttribute("aria-pressed", String(line === index));
    }
    for (const el of document.querySelectorAll<HTMLElement>(".pin")) {
      const id = el.dataset.id!;
      el.classList.toggle("muted", !!active && !active.stops.includes(stationFor.get(id)!));
    }
    info.hidden = !active;
    if (active) info.innerHTML = `${active.name} line · ${active.stops.length} stops ${icon("right")}`;
  }
  function clear() {
    line = -1;
    highlight();
    if (values[selected] !== undefined) drawList();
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
        if (!travel.checked) {
          travel.checked = true;
          travel.dispatchEvent(new Event("change"));
        }
        showRoutes(host === list);
        highlight();
        drawList();
      }
    });
  }
  return {
    svg,
    clear,
    draw(point: (id: string) => Point, projection?: Projection) {
      svg.classList.toggle("compact", !!projection?.compact);
      svg.innerHTML = (projection?.background ?? "") + (travel.checked ? tracks(point, projection) : "");
      highlight();
    },
    render(id: string, current: Record<string, number>) {
      if (selected !== id && line >= 0 && !corridors[line].stops.includes(stationFor.get(id)!)) line = -1;
      selected = id;
      values = current;
      drawList();
    },
  };
}

export const isStop = (id: string) => stations.includes(id);
export const interchange = (id: string) => linesAt(id).length > 1;
