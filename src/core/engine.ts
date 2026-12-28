import type {
  EventSpec,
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
  return { day: 0, values };
}

export interface TickOptions {
  rng: RNG;
  /** Player-driven economic activity landing on this tick. */
  events?: EventSpec[];
  /** Narrative pressures active on this tick. */
  pressures?: PressureEffect[];
  /** Override the world's noise. */
  noise?: number;
  /** Override the world's anchor pull. */
  relax?: number;
}

/**
 * One day. The drivers land first, then the edges move every node by its
 * relative difference with each neighbour, times the relationship strength.
 */
export function tick(world: WorldSpec, state: SimState, opts: TickOptions): SimState {
  const noise = opts.noise ?? world.noise;
  const relax = opts.relax ?? world.relax;
  const s: Record<string, number> = { ...state.values };

  // 1. Player-driven economic activity.
  for (const e of opts.events ?? []) {
    if (e.node in s) s[e.node] += e.delta;
  }

  // 2. Player-driven narrative pressure.
  for (const p of opts.pressures ?? []) {
    const v = s[p.node];
    if (v === undefined || v === null) continue;
    if (p.mode === "cap" && v > p.resting) {
      s[p.node] = p.resting + (v - p.resting) * (1 - p.rate);
    } else if (p.mode === "floor" && v < p.resting) {
      s[p.node] = p.resting - (p.resting - v) * (1 - p.rate);
    }
  }

  // 3. Randomness and the node's own daily activity.
  for (const n of world.nodes) {
    s[n.id] += (opts.rng() * 2 - 1) * noise;
    s[n.id] += (n.resting - s[n.id]) * relax;
  }

  // 4. The edge pass: relative difference times relationship strength.
  //    A trade edge (+1) pulls the two values together. A predation edge (-1)
  //    is zero-sum: the two values are pushed to sum to 100, so one side's
  //    gain is the other's loss and the gap widens as a consequence.
  const delta: Record<string, number> = {};
  for (const n of world.nodes) delta[n.id] = 0;
  for (const e of world.edges) {
    if (e.sign === 1) {
      const flow = e.strength * (s[e.a] - s[e.b]);
      delta[e.a] -= flow;
      delta[e.b] += flow;
    } else {
      const flow = e.strength * (100 - s[e.a] - s[e.b]);
      delta[e.a] += flow;
      delta[e.b] += flow;
    }
  }
  for (const n of world.nodes) s[n.id] += delta[n.id];

  // 5. The scalar is clamped to 0..100.
  for (const n of world.nodes) s[n.id] = clamp(s[n.id]);

  return { day: state.day + 1, values: s };
}
