// World inputs only. A native plugin build needs Node but no browser or Wasm.
import assert from "node:assert/strict";
import { alchemy, calendarDate, general, harvest, months, weekdays, yearLength } from "../src/data/calendar.ts";
import { DEFAULT_SEED, skyrim } from "../src/data/skyrim.ts";

const profiles = { general, harvest, alchemy };
const profileIds = new Map(Object.entries(profiles).map(([id, profile]) => [profile, id]));
const nodes = skyrim.nodes.map(({ seasonality, ...node }) => {
  assert(profileIds.has(seasonality), `Missing seasonal profile for ${node.id}`);
  return { ...node, profile: profileIds.get(seasonality) };
});

export const model = {
  formatVersion: 1,
  seed: DEFAULT_SEED,
  world: { ...skyrim, nodes },
  calendar: { start: calendarDate(0), months, weekdays, yearLength },
  profiles,
};
