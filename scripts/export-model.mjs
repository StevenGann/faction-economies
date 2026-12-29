// Portable inputs and WebAssembly checkpoints for the native replay test.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { Simulation, TIERS } from "../src/core/engine.ts";
import { alchemy, calendarDate, general, harvest, months, weekdays, yearLength } from "../src/data/calendar.ts";
import { corridors } from "../src/data/corridors.ts";
import { DEFAULT_SEED, narratives, skyrim } from "../src/data/skyrim.ts";

const profiles = { general, harvest, alchemy };
const profileIds = new Map(Object.entries(profiles).map(([id, profile]) => [profile, id]));
const nodes = skyrim.nodes.map(({ seasonality, ...node }) => {
  assert(profileIds.has(seasonality), `Missing seasonal profile for ${node.id}`);
  return { ...node, profile: profileIds.get(seasonality) };
});

// All days are destination days. Both ends of a narrative window are inclusive.
const scenarios = [
  { id: "baseline", events: [], windows: [] },
  { id: "silver", events: [{ day: 1, node: "cidhna_mine", delta: -20 }], windows: [] },
  {
    id: "campaign",
    events: [
      { day: 1, node: "belethors", delta: 6 },
      { day: 76, node: "windhelm_docks", delta: -20 },
      { day: 168, node: "pelagia_farm", delta: 20 },
    ],
    windows: [
      { id: "whiterun_empire", from: 1, through: 75 },
      { id: "eastmarch_empire", from: 76, through: 167 },
      { id: "reach_famine", from: 30, through: 90 },
      { id: "rift_cleared", from: 76, through: 137 },
      { id: "thieves_guild_restored", from: 90, through: yearLength },
      { id: "dark_brotherhood_destroyed", from: 75, through: 137 },
      { id: "dark_brotherhood_destroyed", from: 168, through: yearLength },
    ],
  },
];

function advance(sim, stories, scenario, until) {
  let state = sim.snapshot();
  while (state.day < until) {
    const day = state.day + 1;
    state = sim.tick({
      events: scenario.events.filter((e) => e.day === day),
      narratives: stories.filter((story) => scenario.windows.some(
        (w) => w.id === story.id && w.from <= day && day <= w.through,
      )),
    });
  }
  return state;
}

function checkpoints(scenario) {
  const sim = new Simulation(skyrim, DEFAULT_SEED);
  const result = [0, 1, 2, 7, 30, 75, 76, 90, 137, 168, 257, 349, yearLength].map((day) => {
    const { rngState, values, narrativeDays } = advance(sim, narratives, scenario, day);
    // Format 1 stores the generator separately and scores in graph order.
    const state = {
      day,
      values: Object.fromEntries(nodes.map(({ id }) => [id, values[id]])),
      narrativeDays: Object.fromEntries(narratives
        .filter(({ id }) => Object.hasOwn(narrativeDays, id))
        .map(({ id }) => [id, narrativeDays[id]])),
    };
    return { state, rngState, date: calendarDate(day) };
  });
  sim.delete();
  return result;
}

const json = JSON.stringify({
  formatVersion: 1,
  seed: DEFAULT_SEED,
  world: { ...skyrim, nodes },
  calendar: { start: calendarDate(0), months, weekdays, yearLength },
  profiles,
  tiers: TIERS,
  narratives,
  routes: corridors.map(({ id, stops }) => ({ id, stops })),
  scenarios: scenarios.map((s) => ({ ...s, checkpoints: checkpoints(s) })),
}, null, 2) + "\n";

// Rebuild from JSON, resuming the simulation and PRNG at each checkpoint.
// The reference above runs uninterrupted against the in-memory TypeScript data.
const bundle = JSON.parse(json);
const world = {
  ...bundle.world,
  nodes: bundle.world.nodes.map(({ profile, ...node }) => ({
    ...node, seasonality: bundle.profiles[profile],
  })),
};
assert.deepEqual(world, skyrim);
for (const scenario of bundle.scenarios) {
  for (const e of scenario.events) assert(world.nodes.some((n) => n.id === e.node), e.node);
  for (const w of scenario.windows) assert(bundle.narratives.some((n) => n.id === w.id), w.id);
  const sim = new Simulation(world, bundle.seed);
  for (const expected of scenario.checkpoints) {
    const state = advance(sim, bundle.narratives, scenario, expected.state.day);
    const saved = { ...expected.state, rngState: expected.rngState };
    assert.deepEqual(state, saved);
    sim.restore(saved);
  }
  sim.delete();
}

const directory = new URL("../artifacts/", import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(new URL("skyrim-reference.json", directory), json);
console.log(`Verified ${scenarios.length} scenarios and wrote artifacts/skyrim-reference.json`);
