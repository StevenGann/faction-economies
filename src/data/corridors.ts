import type { WorldSpec } from "../core/types.ts";

// Each line is one trade node. Stop order sets the path in both map styles,
// while membership determines which economies trade with the route.
export const corridors = [
  {
    id: "route_western",
    name: "Western",
    color: "#00865d",
    stops: ["solitude", "dragon_bridge", "karthwasten", "markarth", "soljunds_sinkhole", "falkreath"],
  },
  {
    id: "route_northern",
    name: "Northern",
    color: "#0676cf",
    stops: ["dragon_bridge", "morthal", "stonehills", "dawnstar", "winterhold", "windhelm"],
  },
  {
    id: "route_central",
    name: "Central",
    color: "#7842b7",
    stops: ["solitude", "morthal", "whiterun", "pelagia_farm", "riverwood", "helgen"],
  },
  {
    id: "route_plains",
    name: "Plains",
    color: "#edaa0b",
    stops: ["markarth", "rorikstead", "whiterun", "windhelm"],
  },
  {
    id: "route_eastern",
    name: "Eastern",
    color: "#df4734",
    stops: ["windhelm", "kynesgrove", "shors_stone", "riften"],
  },
  {
    id: "route_southern",
    name: "Southern",
    color: "#d12a82",
    stops: ["rorikstead", "falkreath", "helgen", "riften"],
  },
  {
    id: "route_highland",
    name: "Highland",
    color: "#0397aa",
    stops: ["riverwood", "ivarstead", "darkwater_crossing", "shors_stone"],
  },
];

export const stations = [...new Set(corridors.flatMap((line) => line.stops))];

// A local shop uses its settlement's stop. A hold uses its capital.
// These assignments are only for the Routes tab and line highlighting.
export function stationAssignments(world: Pick<WorldSpec, "nodes" | "edges">) {
  const stops = world.nodes.filter((n) => stations.includes(n.id));
  const capitals = stops.filter((n) => n.kind === "capital");
  function linked(id: string, other: string) {
    return world.edges.some(
      (e) => e.sign > 0 && ((e.a === id && e.b === other) || (e.b === id && e.a === other)),
    );
  }
  const assignments = new Map<string, string>();
  for (const n of world.nodes) {
    if (stations.includes(n.id)) {
      assignments.set(n.id, n.id);
      continue;
    }
    const candidates = n.kind === "hold" ? capitals : stops;
    const direct = candidates.find((s) => linked(n.id, s.id));
    const distance = (s: typeof n) => Math.hypot(n.x - s.x, n.y - s.y);
    const closest = candidates.reduce((a, b) => (distance(a) < distance(b) ? a : b));
    assignments.set(n.id, direct?.id ?? closest.id);
  }
  return assignments;
}
