import type { EdgeSpec, Narrative, NodeSpec, WorldSpec } from "../core/types.ts";
import { alchemy, general, harvest } from "./calendar.ts";
import { corridors } from "./corridors.ts";

export const DEFAULT_SEED = 20261228;

const n = (
  id: string,
  name: string,
  kind: NodeSpec["kind"],
  x: number,
  y: number,
  prosperity: number,
  seasonality: NodeSpec["seasonality"] = general,
  resting = prosperity,
): NodeSpec => ({ id, name, kind, x, y, prosperity, resting, seasonality });

/**
 * Authored weights are relative: 0.3 is a major industry, 0.03 a thin link. COUPLING
 * turns a weight into the fraction of the gap moved per day, so a node with half
 * a dozen links still moves at a pace the eye can follow.
 */
const COUPLING = 0.15;

const e = (a: string, b: string, sign: 1 | -1, weight: number): EdgeSpec => ({
  a,
  b,
  sign,
  strength: weight * COUPLING,
});

// The parent's dependence on this child varies by local industry. Demand
// flowing back to the child keeps its own rate. See docs/local-economies.md.
const local = (child: string, parent: string, weight: number, demand = 0.06): EdgeSpec => ({
  ...e(child, parent, 1, weight),
  reverseStrength: demand * COUPLING,
});

const capital = (city: string, hold: string, weight: number) => local(city, hold, weight, 0.1);
const village = (town: string, hold: string, weight: number) => local(town, hold, weight, 0.08);

/**
 * Nodes are roles, not people: a shop survives its keeper. Coordinates are
 * 0..1 on a sketch of the Skyrim map, west to east and north to south.
 */
const nodes: NodeSpec[] = [
  // holds
  n("hold_haafingar", "Haafingar", "hold", 0.22, 0.13, 62),
  n("hold_hjaalmarch", "Hjaalmarch", "hold", 0.34, 0.3, 30),
  n("hold_pale", "The Pale", "hold", 0.5, 0.13, 42),
  n("hold_winterhold", "Winterhold (hold)", "hold", 0.72, 0.12, 22),
  n("hold_eastmarch", "Eastmarch", "hold", 0.84, 0.42, 55),
  n("hold_whiterun", "Whiterun Hold", "hold", 0.5, 0.49, 65),
  n("hold_falkreath", "Falkreath Hold", "hold", 0.44, 0.84, 34),
  n("hold_reach", "The Reach", "hold", 0.12, 0.6, 46),
  n("hold_rift", "The Rift", "hold", 0.79, 0.74, 48),

  // capitals
  n("solitude", "Solitude", "capital", 0.22, 0.18, 68),
  n("morthal", "Morthal", "capital", 0.34, 0.35, 34),
  n("dawnstar", "Dawnstar", "capital", 0.5, 0.18, 45),
  n("winterhold", "Winterhold", "capital", 0.7, 0.17, 22),
  n("windhelm", "Windhelm", "capital", 0.82, 0.38, 58),
  n("whiterun", "Whiterun", "capital", 0.5, 0.54, 70),
  n("markarth", "Markarth", "capital", 0.11, 0.64, 50),
  n("falkreath", "Falkreath", "capital", 0.44, 0.79, 36),
  n("riften", "Riften", "capital", 0.77, 0.69, 52),

  // villages — boundary ones carry an edge to both holds they sit between
  n("dragon_bridge", "Dragon Bridge", "village", 0.27, 0.24, 34),
  n("stonehills", "Stonehills", "village", 0.36, 0.28, 38),
  n("kynesgrove", "Kynesgrove", "village", 0.8, 0.45, 42),
  n("darkwater_crossing", "Darkwater Crossing", "village", 0.71, 0.46, 30),
  n("riverwood", "Riverwood", "village", 0.43, 0.61, 48),
  n("rorikstead", "Rorikstead", "village", 0.3, 0.5, 40),
  n("helgen", "Helgen", "village", 0.47, 0.74, 10),
  n("karthwasten", "Karthwasten", "village", 0.16, 0.53, 34),
  n("soljunds_sinkhole", "Soljund's Sinkhole", "village", 0.2, 0.7, 26),
  n("ivarstead", "Ivarstead", "village", 0.65, 0.6, 38),
  n("shors_stone", "Shor's Stone", "village", 0.84, 0.6, 38),

  // businesses — Whiterun and its villages
  n("belethors", "Belethor's General Goods", "business", 0.505, 0.545, 48),
  n("whiterun_market", "Plains District Market", "business", 0.5, 0.55, 58),
  n("warmaidens", "Warmaiden's", "business", 0.493, 0.556, 55),
  n("honningbrew", "Honningbrew Meadery", "business", 0.55, 0.49, 52),
  n("battleborn_farm", "Battle-Born Farm", "business", 0.46, 0.59, 48, harvest),
  n("pelagia_farm", "Pelagia Farm", "business", 0.43, 0.51, 42, harvest),
  n("chillfurrow_farm", "Chillfurrow Farm", "business", 0.56, 0.57, 42, harvest),
  n("riverwood_trader", "Riverwood Trader", "business", 0.425, 0.615, 44),
  n("riverwood_mill", "Riverwood Lumber Mill", "business", 0.445, 0.64, 46),
  n("cowflop_farm", "Cowflop Farm", "business", 0.315, 0.515, 40, harvest),

  // Solitude
  n("angelines", "Angeline's Aromatics", "business", 0.215, 0.165, 50, alchemy),
  n("bits_and_pieces", "Bits and Pieces", "business", 0.228, 0.172, 42),
  n("solitude_sawmill", "Solitude Sawmill", "business", 0.245, 0.19, 50),
  n("katlas_farm", "Katla's Farm", "business", 0.238, 0.205, 46, harvest),
  n("east_empire_warehouse", "East Empire Company Warehouse", "business", 0.21, 0.19, 62),
  n("solitude_docks", "Solitude Docks", "business", 0.225, 0.2, 64),
  n("dragon_bridge_mill", "Dragon Bridge Lumber Camp", "business", 0.265, 0.245, 42),

  // Hjaalmarch, the Pale, Winterhold
  n("morthal_mill", "Morthal Lumber Mill", "business", 0.335, 0.345, 34),
  n("thaumaturgists_hut", "Thaumaturgist's Hut", "business", 0.345, 0.355, 32, alchemy),
  n("rockwallow_mine", "Rockwallow Mine", "business", 0.365, 0.265, 42),
  n("dawnstar_fishing", "Dawnstar Fishing", "business", 0.5, 0.165, 42),
  n("iron_breaker_mine", "Iron-Breaker Mine", "business", 0.495, 0.155, 42),
  n("quicksilver_mine", "Quicksilver Mine", "business", 0.515, 0.165, 44),
  n("frozen_hearth", "The Frozen Hearth", "business", 0.705, 0.18, 30),
  n("birnas", "Birna's Oddments", "business", 0.695, 0.175, 22),

  // Eastmarch
  n("brandy_mug_farm", "Brandy-Mug Farm", "business", 0.86, 0.35, 42, harvest),
  n("hlaalu_farm", "Hlaalu Farm", "business", 0.875, 0.37, 46, harvest),
  n("hollyfrost_farm", "Hollyfrost Farm", "business", 0.845, 0.33, 42, harvest),
  n("windhelm_docks", "Windhelm Docks", "business", 0.87, 0.395, 56),
  n("steamscorch_mine", "Steamscorch Mine", "business", 0.805, 0.455, 42),
  n("goldenrock_mine", "Goldenrock Mine", "business", 0.705, 0.465, 32),

  // Falkreath, the Reach, the Rift
  n("falkreath_lumber_mill", "Falkreath Lumber Mill", "business", 0.455, 0.795, 36),
  n("corpselight_farm", "Corpselight Farm", "business", 0.425, 0.785, 34, harvest),
  n("cidhna_mine", "Cidhna Mine", "business", 0.1, 0.655, 34),
  n("arnleif_and_sons", "Arnleif and Sons Trading Company", "business", 0.12, 0.635, 38),
  n("sanuarach_mine", "Sanuarach Mine", "business", 0.15, 0.545, 34),
  n("blackbriar_meadery", "Black-Briar Meadery", "business", 0.785, 0.685, 62),
  n("goldenglow_farm", "Goldenglow Estate", "business", 0.74, 0.69, 48, harvest),
  n("riften_fishery", "Riften Fishery", "business", 0.755, 0.69, 52),
  n("ivarstead_mill", "Ivarstead Sawmill", "business", 0.655, 0.605, 38),
  n("snow_shod_farm", "Snow-Shod Farm", "business", 0.8, 0.735, 42, harvest),
  n("redbelly_mine", "Redbelly Mine", "business", 0.855, 0.605, 40),

  // guilds and factions
  n("companions", "Companions", "guild", 0.515, 0.56, 55),
  n("college", "College of Winterhold", "guild", 0.725, 0.15, 42),
  n("thieves_guild", "Thieves Guild", "guild", 0.79, 0.7, 50),
  n("dark_brotherhood", "Dark Brotherhood", "guild", 0.42, 0.77, 24),
  n("east_empire", "East Empire Company", "faction", 0.2, 0.16, 62),
  n("khajiit_caravans", "Khajiit Caravans", "faction", 0.5, 0.62, 34),
  n("stormcloaks", "Stormcloak Army", "faction", 0.86, 0.41, 46),
  n("imperial_legion", "Imperial Legion", "faction", 0.25, 0.2, 62),
  n("thalmor", "Thalmor", "faction", 0.19, 0.12, 62),

  // bandits — one per hold, inversely linked to local prosperity
  n("bandits_haafingar", "Bandits — Haafingar", "bandit", 0.3, 0.16, 26),
  n("bandits_hjaalmarch", "Bandits — Hjaalmarch", "bandit", 0.38, 0.36, 38),
  n("bandits_pale", "Bandits — The Pale", "bandit", 0.56, 0.12, 32),
  n("bandits_winterhold", "Bandits — Winterhold", "bandit", 0.76, 0.1, 46),
  n("bandits_eastmarch", "Bandits — Eastmarch", "bandit", 0.9, 0.45, 30),
  n("bandits_whiterun", "Bandits — Whiterun Hold", "bandit", 0.57, 0.46, 24),
  n("bandits_falkreath", "Bandits — Falkreath Hold", "bandit", 0.36, 0.86, 40),
  n("bandits_reach", "Bandits — The Reach", "bandit", 0.06, 0.66, 42),
  n("bandits_rift", "Bandits — The Rift", "bandit", 0.74, 0.8, 32),

  // Forsworn — positively linked to the Reach
  n("forsworn", "Forsworn", "forsworn", 0.1, 0.58, 34),
];

/**
 * The Empire and the Dominion fund the Legion and the Thalmor from outside
 * Skyrim. Their local links influence recipients while the sources stay fixed.
 */
for (const id of ["imperial_legion", "thalmor"]) {
  const node = nodes.find((x) => x.id === id);
  if (node) node.pinned = true;
}

const edges: EdgeSpec[] = [
  // Capital and village influence on their home hold. The Reach has several
  // mining centers. Stonehills supplies a large part of small Hjaalmarch.
  capital("solitude", "hold_haafingar", 0.34),
  capital("morthal", "hold_hjaalmarch", 0.18),
  capital("dawnstar", "hold_pale", 0.30),
  capital("winterhold", "hold_winterhold", 0.20),
  capital("windhelm", "hold_eastmarch", 0.32),
  capital("whiterun", "hold_whiterun", 0.26),
  capital("markarth", "hold_reach", 0.26),
  capital("falkreath", "hold_falkreath", 0.30),
  capital("riften", "hold_rift", 0.30),

  village("dragon_bridge", "hold_haafingar", 0.08),
  village("stonehills", "hold_hjaalmarch", 0.16),
  village("kynesgrove", "hold_eastmarch", 0.07),
  village("darkwater_crossing", "hold_eastmarch", 0.06),
  village("riverwood", "hold_whiterun", 0.09),
  village("rorikstead", "hold_whiterun", 0.12),
  village("helgen", "hold_falkreath", 0.02),
  village("karthwasten", "hold_reach", 0.16),
  village("soljunds_sinkhole", "hold_reach", 0.06),
  village("ivarstead", "hold_rift", 0.06),
  village("shors_stone", "hold_rift", 0.06),

  // boundary villages — a second, thinner link to the neighbouring hold
  e("riverwood", "hold_falkreath", 1, 0.03),
  e("darkwater_crossing", "hold_rift", 1, 0.03),
  e("shors_stone", "hold_eastmarch", 1, 0.03),
  e("dragon_bridge", "hold_hjaalmarch", 1, 0.03),
  e("stonehills", "hold_pale", 1, 0.03),
  e("helgen", "hold_rift", 1, 0.01),
  e("karthwasten", "hold_haafingar", 1, 0.03),

  // hold <-> hold trade
  e("hold_haafingar", "hold_hjaalmarch", 1, 0.03),
  e("hold_haafingar", "hold_reach", 1, 0.03),
  e("hold_hjaalmarch", "hold_pale", 1, 0.03),
  e("hold_hjaalmarch", "hold_whiterun", 1, 0.03),
  e("hold_pale", "hold_winterhold", 1, 0.03),
  e("hold_pale", "hold_eastmarch", 1, 0.03),
  e("hold_winterhold", "hold_eastmarch", 1, 0.03),
  e("hold_eastmarch", "hold_rift", 1, 0.03),
  e("hold_eastmarch", "hold_whiterun", 1, 0.03),
  e("hold_whiterun", "hold_falkreath", 1, 0.03),
  e("hold_whiterun", "hold_reach", 1, 0.03),
  e("hold_whiterun", "hold_rift", 1, 0.03),
  e("hold_falkreath", "hold_rift", 1, 0.03),

  // Whiterun trades through general merchants and the market stalls.
  // Pelagia's produce reaches the city through the market.
  local("belethors", "whiterun", 0.22),
  local("whiterun_market", "whiterun", 0.14),
  local("pelagia_farm", "whiterun_market", 0.10),
  local("warmaidens", "whiterun", 0.06),
  local("honningbrew", "whiterun", 0.04),
  local("battleborn_farm", "whiterun", 0.04),
  local("chillfurrow_farm", "whiterun", 0.04),
  local("riverwood_trader", "riverwood", 0.10),
  local("riverwood_mill", "riverwood", 0.20),
  local("cowflop_farm", "rorikstead", 0.22),

  // Company cargo passes through the warehouse and the port once.
  local("east_empire", "east_empire_warehouse", 0.16, 0.10),
  local("east_empire_warehouse", "solitude_docks", 0.18),
  local("solitude_docks", "solitude", 0.30),
  local("angelines", "solitude", 0.04),
  local("bits_and_pieces", "solitude", 0.04),
  local("solitude_sawmill", "solitude", 0.04),
  local("katlas_farm", "solitude", 0.03),
  local("dragon_bridge_mill", "dragon_bridge", 0.20),

  // Northern towns. College visitors provide much of the inn's business.
  local("morthal_mill", "morthal", 0.20),
  local("thaumaturgists_hut", "morthal", 0.06),
  local("rockwallow_mine", "stonehills", 0.26),
  local("iron_breaker_mine", "dawnstar", 0.13),
  local("quicksilver_mine", "dawnstar", 0.13),
  local("dawnstar_fishing", "dawnstar", 0.12),
  local("college", "frozen_hearth", 0.16, 0.02),
  local("frozen_hearth", "winterhold", 0.14),
  local("birnas", "winterhold", 0.08),

  // Shatter-Shield shipping continues while the Company's branch is blocked.
  local("windhelm_docks", "windhelm", 0.30),
  local("brandy_mug_farm", "windhelm", 0.04),
  local("hlaalu_farm", "windhelm", 0.04),
  local("hollyfrost_farm", "windhelm", 0.04),
  local("steamscorch_mine", "kynesgrove", 0.24),
  local("goldenrock_mine", "darkwater_crossing", 0.24),

  // Falkreath lumber, Reach silver, and the Rift's fisheries and mead.
  local("falkreath_lumber_mill", "falkreath", 0.28),
  local("corpselight_farm", "falkreath", 0.05),
  local("cidhna_mine", "markarth", 0.30),
  local("arnleif_and_sons", "markarth", 0.05),
  local("sanuarach_mine", "karthwasten", 0.26),
  local("goldenglow_farm", "blackbriar_meadery", 0.16),
  local("blackbriar_meadery", "riften", 0.18),
  local("riften_fishery", "riften", 0.18),
  local("snow_shod_farm", "riften", 0.04),
  local("ivarstead_mill", "ivarstead", 0.16),
  local("redbelly_mine", "shors_stone", 0.24),

  // guilds and factions
  e("companions", "whiterun", 1, 0.1),
  e("thieves_guild", "riften", 1, 0.1),
  e("dark_brotherhood", "hold_falkreath", 1, 0.05),
  // caravans touch the holds whose roads they work
  e("khajiit_caravans", "hold_whiterun", 1, 0.03),
  e("khajiit_caravans", "hold_rift", 1, 0.03),
  e("khajiit_caravans", "hold_pale", 1, 0.03),
  e("khajiit_caravans", "hold_reach", 1, 0.03),
  e("khajiit_caravans", "hold_eastmarch", 1, 0.03),
  // Stormcloaks are funded from within Skyrim: Windhelm and the hold they stand in.
  e("stormcloaks", "hold_eastmarch", 1, 0.15),
  e("stormcloaks", "windhelm", 1, 0.08),
  e("stormcloaks", "hold_whiterun", 1, 0.04),
  e("stormcloaks", "hold_rift", 1, 0.04),
  e("stormcloaks", "hold_pale", 1, 0.04),
  e("stormcloaks", "hold_hjaalmarch", 1, 0.04),
  e("stormcloaks", "hold_winterhold", 1, 0.04),

  // bandits — negative: local prosperity turns them into farmers; poverty turns
  // farmers into bandits.
  e("bandits_haafingar", "hold_haafingar", -1, 0.08),
  e("bandits_hjaalmarch", "hold_hjaalmarch", -1, 0.08),
  e("bandits_pale", "hold_pale", -1, 0.08),
  e("bandits_winterhold", "hold_winterhold", -1, 0.08),
  e("bandits_eastmarch", "hold_eastmarch", -1, 0.08),
  e("bandits_whiterun", "hold_whiterun", -1, 0.08),
  e("bandits_falkreath", "hold_falkreath", -1, 0.08),
  e("bandits_reach", "hold_reach", -1, 0.08),
  e("bandits_rift", "hold_rift", -1, 0.08),
  e("bandits_haafingar", "solitude", -1, 0.03),
  e("bandits_hjaalmarch", "morthal", -1, 0.03),
  e("bandits_pale", "dawnstar", -1, 0.03),
  e("bandits_winterhold", "winterhold", -1, 0.03),
  e("bandits_eastmarch", "windhelm", -1, 0.03),
  e("bandits_whiterun", "whiterun", -1, 0.03),
  e("bandits_falkreath", "falkreath", -1, 0.03),
  e("bandits_reach", "markarth", -1, 0.03),
  e("bandits_rift", "riften", -1, 0.03),

  // Forsworn — positive: a richer Reach means more to trade with and more to raid.
  e("forsworn", "hold_reach", 1, 0.08),
  e("forsworn", "markarth", 1, 0.03),
  e("forsworn", "karthwasten", 1, 0.03),
  e("forsworn", "soljunds_sinkhole", 1, 0.03),
  // Outside money. The Legion and the Thalmor are pinned sources: whatever the
  // holds do, their own value does not move, and what they spend lands here.
  e("imperial_legion", "hold_haafingar", 1, 0.1),
  e("imperial_legion", "solitude", 1, 0.05),
  e("imperial_legion", "hold_hjaalmarch", 1, 0.04),
  e("imperial_legion", "hold_falkreath", 1, 0.05),
  e("imperial_legion", "hold_reach", 1, 0.05),
  e("thalmor", "hold_haafingar", 1, 0.05),
  e("thalmor", "solitude", 1, 0.03),
];

// Both maps already draw the routes as lines. Only these economies and their
// direct links need markers, inspector entries and dashed paths.
export const mapGraph = { nodes, edges };

// A route starts at its stops' mean prosperity and then trades independently.
// Its centroid supplies the world coordinates without adding a map marker.
const routeNodes = corridors.map(({ id, name, stops }) => {
  const members = stops.map((stop) => {
    const member = nodes.find((node) => node.id === stop);
    if (!member) throw new Error(`Unknown stop ${stop} on ${name} Route`);
    return member;
  });
  const mean = (key: "x" | "y" | "prosperity") =>
    members.reduce((sum, member) => sum + member[key], 0) / members.length;
  return n(id, `${name} Route`, "route", mean("x"), mean("y"), mean("prosperity"));
});
const routeEdges = corridors.flatMap(({ id, stops }) => stops.map((stop) => e(id, stop, 1, 0.08)));

/** Narrative pressures the player can turn on. */
export const narratives: Narrative[] = [
  {
    id: "whiterun_empire",
    label: "Civil War — Whiterun Hold falls to the Empire",
    effects: [
      { node: "hold_whiterun", mode: "cap", resting: 40, rate: 0.04 },
      { node: "whiterun", mode: "cap", resting: 45, rate: 0.02 },
    ],
  },
  {
    id: "eastmarch_empire",
    label: "Civil War — Eastmarch falls to the Empire",
    effects: [
      { node: "hold_eastmarch", mode: "cap", resting: 35, rate: 0.05 },
      { node: "stormcloaks", mode: "cap", resting: 25, rate: 0.06 },
    ],
  },
  {
    id: "reach_famine",
    label: "Famine in the Reach",
    effects: [
      { node: "hold_reach", mode: "cap", resting: 28, rate: 0.05 },
      { node: "markarth", mode: "cap", resting: 34, rate: 0.04 },
    ],
  },
  {
    id: "rift_cleared",
    label: "Bandit camps cleared in the Rift",
    effects: [{ node: "bandits_rift", mode: "cap", resting: 12, rate: 0.06 }],
  },
  {
    id: "dark_brotherhood_destroyed",
    label: "Destroy the Dark Brotherhood",
    effects: [],
    // Nobody is doing the quiet work any more: the day-to-day gets noisier
    // by a little more every tick they are gone.
    noisePerDay: 0.005,
  },
  {
    id: "thieves_guild_restored",
    label: "Thieves Guild restored (Mercer defeated)",
    effects: [
      // The guild rules the underworld again: bandits across Skyrim get
      // squeezed. The guild itself is back in the way it was before Mercer.
      { kinds: ["bandit"], mode: "cap", resting: 22, rate: 0.03 },
      { node: "thieves_guild", mode: "floor", resting: 65, rate: 0.02 },
    ],
  },
];

export const skyrim: WorldSpec = {
  name: "Skyrim",
  nodes: [...nodes, ...routeNodes],
  edges: [...edges, ...routeEdges],
  noise: 1,
  relax: 0.05,
  // The anchor is a node's inertia. A capital or a hold is a big economy and
  // takes months to move; an independent farm or a hamlet feels every bad week;
  // bandits are held a bit harder than their neighbours because the predation
  // edge is self-reinforcing and needs the anchor to stay off the rails.
  relaxByKind: {
    hold: 0.05,
    capital: 0.05,
    guild: 0.04,
    faction: 0.03,
    village: 0.02,
    route: 0.02,
    business: 0.01,
    bandit: 0.06,
    forsworn: 0.05,
  },
};
