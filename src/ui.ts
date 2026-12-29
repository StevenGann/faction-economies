import {
  createElement,
  Map as Atlas,
  ScrollText,
  SlidersHorizontal,
  BookOpen,
  CircleQuestionMark,
  Search,
  Layers,
  ChevronDown,
  ChevronRight,
  Minus,
  Plus,
  Maximize,
  X,
  Sun,
  Leaf,
  Snowflake,
  Sprout,
  History,
  Coins,
  ChartSpline,
  RotateCcw,
  Globe,
  Play,
  Pause,
  Castle,
  House,
  Wheat,
  Pickaxe,
  Warehouse,
  Store,
  Shield,
  Flag,
  Anvil,
  Swords,
  Trees,
  Beer,
  Fish,
  Anchor,
  FlaskConical,
  Skull,
  Landmark,
  LockKeyhole,
  Tent,
  Route,
} from "lucide";
import { alchemy } from "./data/calendar.ts";
import { mapGraph } from "./data/skyrim.ts";
import { tierOf } from "./core/engine.ts";
import type { NodeSpec } from "./core/types.ts";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const nodes = new Map(mapGraph.nodes.map((n) => [n.id, n]));
export const node = (id: string) => nodes.get(id)!;
export const title = (s: string) => s[0].toUpperCase() + s.slice(1);
export const tone = (value: number) => `var(--${tierOf(value).key})`;

const icons = {
  map: Atlas,
  metro: Route,
  scroll: ScrollText,
  settings: SlidersHorizontal,
  book: BookOpen,
  help: CircleQuestionMark,
  search: Search,
  layers: Layers,
  down: ChevronDown,
  right: ChevronRight,
  plus: Plus,
  minus: Minus,
  fit: Maximize,
  x: X,
  Autumn: Leaf,
  Winter: Snowflake,
  Spring: Sprout,
  Summer: Sun,
  log: History,
  coins: Coins,
  chart: ChartSpline,
  reset: RotateCcw,
  globe: Globe,
  play: Play,
  pause: Pause,
  lock: LockKeyhole,
  hold: Shield,
  capital: Castle,
  village: House,
  route: Route,
  business: Store,
  faction: Flag,
  guild: Landmark,
  bandit: Skull,
  forsworn: Tent,
  farm: Wheat,
  mine: Pickaxe,
  warehouse: Warehouse,
  forge: Anvil,
  swords: Swords,
  mill: Trees,
  mead: Beer,
  fish: Fish,
  docks: Anchor,
  alchemy: FlaskConical,
};

export function icon(name: keyof typeof icons) {
  return createElement(icons[name], { "aria-hidden": "true", "stroke-width": 1.7 }).outerHTML;
}
export function emblem(n: NodeSpec) {
  if (n.seasonality === alchemy) return icon("alchemy");
  const type = (["farm", "mine", "warehouse", "mill", "mead", "fish", "docks"] as const)
    .find((k) => n.id.includes(k));
  return icon(type ?? (n.id === "warmaidens" ? "forge" : n.id === "companions" ? "swords" : n.kind));
}

export function neighbors(id: string) {
  return mapGraph.edges
    .filter((e) => e.a === id || e.b === id)
    .map((e) => ({
      other: node(e.a === id ? e.b : e.a),
      sign: e.sign,
      incoming: e.a === id ? e.reverseStrength ?? e.strength : e.strength,
    }));
}

export function region(n: NodeSpec) {
  const homes = mapGraph.nodes.filter((c) => c.kind === "capital");
  const hold = n.kind === "hold" ? n : neighbors(n.id).find((e) => e.other.kind === "hold")?.other;
  const distance = (c: NodeSpec) => Math.hypot(c.x - n.x, c.y - n.y);
  const capital =
    hold && n.kind !== "faction"
      ? neighbors(hold.id).find((e) => e.other.kind === "capital")!.other
      : homes.sort((a, b) => distance(a) - distance(b))[0];
  return { capital, hold: neighbors(capital.id).find((e) => e.other.kind === "hold")!.other };
}
