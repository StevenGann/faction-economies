export type Kind =
  | "hold"
  | "capital"
  | "village"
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
}

export interface EdgeSpec {
  a: string;
  b: string;
  /** +1 for trade (the gap closes), -1 for predation (the gap widens). */
  sign: 1 | -1;
  /** Fraction of the gap moved per day. */
  strength: number;
}

export interface WorldSpec {
  name: string;
  nodes: NodeSpec[];
  edges: EdgeSpec[];
  /** Per-node random step each tick, in prosperity points. */
  noise: number;
  /** Pull toward `resting` each tick. */
  relax: number;
}

export interface PressureEffect {
  node: string;
  /** "cap" pulls a node down when above resting; "floor" lifts it when below. */
  mode: "cap" | "floor";
  resting: number;
  rate: number;
}

export interface Narrative {
  id: string;
  label: string;
  effects: PressureEffect[];
}

export interface EventSpec {
  node: string;
  delta: number;
}

export interface SimState {
  day: number;
  values: Record<string, number>;
}

export type RNG = () => number;
