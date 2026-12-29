export type Kind =
  | "hold"
  | "capital"
  | "village"
  | "route"
  | "business"
  | "guild"
  | "faction"
  | "bandit"
  | "forsworn";

export interface NodeSpec {
  id: string;
  name: string;
  kind: Kind;
  /** 0..1 across the map, west to east. */
  x: number;
  /** 0..1 down the map, north to south. */
  y: number;
  /** Starting value, 0..100. */
  prosperity: number;
  /** The value the node's own daily activity pulls it toward, 0..100. */
  resting: number;
  /** Repeating daily changes to the resting target, starting at day zero. */
  seasonality?: { label: string; offsets: readonly number[] };
  /**
   * Held at a constant value by an outside power: no noise, no anchor, and the
   * edges move the other end but not this one. A source, not a participant.
   */
  pinned?: boolean;
}

export interface EdgeSpec {
  a: string;
  b: string;
  /** +1 for trade (the gap closes), -1 for predation (the gap widens). */
  sign: 1 | -1;
  /** Fraction of the gap that a transmits to b each day. */
  strength: number;
  /** Influence of b on a, defaulting to the same rate in both directions. */
  reverseStrength?: number;
}

export interface WorldSpec {
  name: string;
  nodes: NodeSpec[];
  edges: EdgeSpec[];
  /** Per-node random step each tick, in prosperity points. */
  noise: number;
  /** Pull toward `resting` each tick. */
  relax: number;
  /** Per-kind anchor pull. Falls back to `relax`. */
  relaxByKind?: Partial<Record<Kind, number>>;
}

export interface PressureEffect {
  node?: string;
  /** Target every node of these kinds instead of one node. */
  kinds?: Kind[];
  /** "cap" pulls a node down when above resting; "floor" lifts it when below. */
  mode: "cap" | "floor";
  resting: number;
  rate: number;
}

export interface Narrative {
  id: string;
  label: string;
  effects: PressureEffect[];
  /**
   * Extra Brownian motion added to EVERY tick this narrative has been active.
   * Nobody is hunting them: the noise grows a little every day they are gone.
   */
  noisePerDay?: number;
}

export interface EventSpec {
  node: string;
  delta: number;
}

export interface SimState {
  day: number;
  values: Record<string, number>;
  /** Ticks each narrative has been active, keyed by narrative id. */
  narrativeDays: Record<string, number>;
}

export type RNG = () => number;
