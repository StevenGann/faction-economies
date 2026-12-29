import load from "../../build/wasm/economies.mjs";
import type { EventSpec, Narrative, NodeSpec, PressureEffect, SimState, WorldSpec } from "./types.ts";

export interface TickOptions {
  events?: EventSpec[];
  pressures?: PressureEffect[];
  narratives?: Narrative[];
  noise?: number;
  relax?: number;
  relaxScale?: number;
  seasonScale?: number;
}

export interface Tier {
  key: string;
  label: string;
  max: number;
}

// Each instance owns a native world. Snapshots contain only copied JS data.
export interface Simulation {
  snapshot(): SimState;
  restore(state: SimState): void;
  tick(options: TickOptions): SimState;
  reset(seed: number): SimState;
  delete(): void;
}

export interface Bindings {
  Simulation: new (world: WorldSpec, seed: number) => Simulation;
  tiers(): Tier[];
  tierIndex(value: number): number;
  restingTarget(node: NodeSpec, day: number, scale: number): number;
}

const engine = await load();
export const Simulation = engine.Simulation;
export const TIERS = engine.tiers();

export function tierOf(value: number): Tier {
  return TIERS[engine.tierIndex(value)];
}

export function restingTarget(node: NodeSpec, day: number, scale = 1): number {
  return engine.restingTarget(node, day, scale);
}

// Map geometry uses arbitrary limits independent of prosperity.
export function clamp(value: number, lo = 0, hi = 100): number {
  return Math.min(hi, Math.max(lo, value));
}
