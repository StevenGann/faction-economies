import type {
  EventSpec,
  Narrative,
  NodeSpec,
  PressureEffect,
  RNG,
  SimState,
  WorldSpec,
} from "./types.ts";

export interface Tier {
  key: string;
  label: string;
  max: number;
}

export const TIERS: Tier[] = [
  { key: "destitute", label: "destitute", max: 24 },
  { key: "struggling", label: "struggling", max: 39 },
  { key: "steady", label: "steady", max: 49 },
  { key: "prospering", label: "prospering", max: 64 },
  { key: "thriving", label: "thriving", max: 100 },
];

export function tierOf(value: number): Tier {
  for (const t of TIERS) if (value <= t.max) return t;
  return TIERS[TIERS.length - 1];
}

export function clamp(value: number, lo = 0, hi = 100): number {
  return Math.min(hi, Math.max(lo, value));
}

export function createState(world: WorldSpec): SimState {
  const values: Record<string, number> = {};
  for (const n of world.nodes) values[n.id] = clamp(n.prosperity);
  return { day: 0, values, narrativeDays: {} };
}

export interface TickOptions {
  rng: RNG;
  /** Player-driven economic activity landing on this tick. */
  events?: EventSpec[];
  /** Narrative pressures active on this tick. */
  pressures?: PressureEffect[];
  /** Narratives active on this tick. Their effects and noise ramp apply. */
  narratives?: Narrative[];
  /** Override the world's noise. */
  noise?: number;
  /** Override the world's anchor pull for every node. */
  relax?: number;
  /** Multiplier on the world's (per-kind) anchor pull. */
  relaxScale?: number;
  /** Zero restores the unmodified resting targets. */
  seasonScale?: number;
}

export function restingTarget(node: NodeSpec, day: number, seasonScale = 1): number {
  if (node.pinned) return node.prosperity;
  const offsets = node.seasonality?.offsets;
  if (!offsets?.length) return node.resting;
  return clamp(node.resting + offsets[day % offsets.length] * seasonScale);
}

function anchorOf(world: WorldSpec, kind: string): number {
  const byKind = world.relaxByKind as Record<string, number> | undefined;
  return byKind?.[kind] ?? world.relax;
}

/** One narrative's effects, with kind-targeted effects expanded per node. */
function expand(world: WorldSpec, effects: PressureEffect[]): PressureEffect[] {
  const out: PressureEffect[] = [];
  for (const e of effects) {
    if (e.kinds) {
      for (const n of world.nodes) {
        if (e.kinds.includes(n.kind)) out.push({ ...e, node: n.id });
      }
    } else if (e.node) {
      out.push(e);
    }
  }
  return out;
}

/**
 * One day. The drivers land first, then the edges move every node by its
 * relative difference with each neighbour, times the relationship strength.
 *
 * A trade edge (+1) closes the gap between the two values. A predation edge
 * (-1) widens it: the richer end of a predation link gains and the poorer end
 * loses. That makes a bandit pair self-reinforcing, which is why the anchor
 * has to exist — a node's own daily activity is what keeps the gap from
 * running to the rails.
 */
export function tick(world: WorldSpec, state: SimState, opts: TickOptions): SimState {
  const s: Record<string, number> = { ...state.values };
  const pinned = new Set(world.nodes.filter((n) => n.pinned).map((n) => n.id));

  // 0. Narrative clock. A narrative's first tick counts as day 0, so an effect
  //    that says "per tick" cannot act on the day it is switched on.
  const activeNarratives = opts.narratives ?? [];
  const narrativeDays: Record<string, number> = { ...(state.narrativeDays ?? {}) };
  let noiseRamp = 0;
  for (const na of activeNarratives) {
    const before = narrativeDays[na.id] ?? 0;
    narrativeDays[na.id] = before + 1;
    noiseRamp += (na.noisePerDay ?? 0) * before;
  }
  const noise = (opts.noise ?? world.noise) + noiseRamp;
  const relaxScale = opts.relaxScale ?? 1;

  // 1. Player-driven economic activity.
  for (const e of opts.events ?? []) {
    if (e.node in s && !pinned.has(e.node)) s[e.node] += e.delta;
  }

  // 2. Player-driven narrative pressure.
  const pressures: PressureEffect[] = [
    ...(opts.pressures ?? []),
    ...activeNarratives.flatMap((na) => expand(world, na.effects)),
  ];
  for (const p of pressures) {
    if (!p.node) continue;
    const v = s[p.node];
    if (v === undefined || v === null || pinned.has(p.node)) continue;
    if (p.mode === "cap" && v > p.resting) {
      s[p.node] = p.resting + (v - p.resting) * (1 - p.rate);
    } else if (p.mode === "floor" && v < p.resting) {
      s[p.node] = p.resting - (p.resting - v) * (1 - p.rate);
    }
  }

  // 3. Randomness and the node's own daily activity.
  for (const n of world.nodes) {
    if (pinned.has(n.id)) {
      s[n.id] = n.prosperity;
      continue;
    }
    s[n.id] += (opts.rng() * 2 - 1) * noise;
    const relax = opts.relax ?? anchorOf(world, n.kind) * relaxScale;
    const target = restingTarget(n, state.day + 1, opts.seasonScale);
    s[n.id] += (target - s[n.id]) * relax;
  }

  // 4. The edge pass: relative difference times relationship strength.
  //    +1 closes the gap, -1 widens it. A pinned node keeps its value, so the
  //    other end takes the whole move.
  const delta: Record<string, number> = {};
  for (const n of world.nodes) delta[n.id] = 0;
  for (const e of world.edges) {
    const gap = e.sign * (s[e.a] - s[e.b]);
    if (!pinned.has(e.a)) delta[e.a] -= (e.reverseStrength ?? e.strength) * gap;
    if (!pinned.has(e.b)) delta[e.b] += e.strength * gap;
  }
  for (const n of world.nodes) if (!pinned.has(n.id)) s[n.id] += delta[n.id];

  // 5. The scalar is clamped to 0..100.
  for (const n of world.nodes) s[n.id] = clamp(s[n.id]);

  return { day: state.day + 1, values: s, narrativeDays };
}
