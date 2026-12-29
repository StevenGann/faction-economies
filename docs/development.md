# Developing Faction Economies

Start with the [local setup and silver shortage experiment](../README.md#run-locally).
The model runs without the browser. This makes it possible to test changes to
Skyrim's economy and compare a native implementation against the same inputs.

## Where changes belong

| Files | Responsibility |
|---|---|
| [types.ts](../src/core/types.ts) | Data contracts for the graph, events, narrative pressures and daily state |
| [engine.ts](../src/core/engine.ts) | State creation, daily tick, seasonal targets and tier lookup |
| [rng.ts](../src/core/rng.ts) | Seeded Mulberry32 stream and its resumable state |
| [skyrim.ts](../src/data/skyrim.ts) | Role IDs, starting scores, weights, narrative definitions and defaults |
| [calendar.ts](../src/data/calendar.ts) | Skyrim dates, seasons and repeating target adjustments |
| [corridors.ts](../src/data/corridors.ts) | The seven routes, their actual stops and nearby stations for navigation |
| [main.ts](../src/main.ts) | Browser session, controls, time advancement, history, ledger and dialogs |
| [ui.ts](../src/ui.ts) | Shared names, icons, regional context and incoming connection rates |
| [atlas.ts](../src/atlas.ts) | Map interaction, terrain placement, detail layers and label layout |
| [metro.ts](../src/metro.ts) and [metro-layout.ts](../src/data/metro-layout.ts) | Shared line selection and stop lists, Metro geometry and compact layouts |
| [index.html](../index.html), [style.css](../src/style.css), [metro.css](../src/metro.css) | Page structure, default theme and Metro overrides |

## Run the model without a browser

Save this example as `example.mjs` in the repository root and run
`node example.mjs`. It applies the mine loss once and prints day 30.

```js
import { createState, tick, tierOf } from "./src/core/engine.ts";
import { mulberry32 } from "./src/core/rng.ts";
import { DEFAULT_SEED, skyrim } from "./src/data/skyrim.ts";
import { dateLabel } from "./src/data/calendar.ts";

const rng = mulberry32(DEFAULT_SEED);
let state = createState(skyrim);
for (let day = 1; day <= 30; day++) {
  const events = day === 1 ? [{ node: "cidhna_mine", delta: -20 }] : [];
  state = tick(skyrim, state, { rng, events });
}
const { markarth, hold_reach } = state.values;
console.log(dateLabel(state.day), markarth, tierOf(markarth).key, hold_reach);
```

Expect Markarth near 40.3283 (steady) and the Reach near 43.3283. For a
control, start again with a fresh generator and empty events. Reusing the
first run's generator would give the control different noise.

### State and inputs

`createState(world)` initializes day zero. `tick(world, state, options)` returns
a new state and advances the supplied RNG. Keep the returned state and reuse
the generator for the next day.

| Input | Lifetime and behavior |
|---|---|
| `WorldSpec` | Ordered node and edge definitions plus baseline noise and relaxation. Treat these as read-only during a run. |
| `SimState` | Last completed day, values by role ID and cumulative active ticks by narrative ID. |
| `rng` | Required function returning a value in [0, 1). For exact replay, save `rng.getState()` from Mulberry32 alongside the state. |
| `events` | One-time point changes. Supply each on its destination day only. |
| `pressures` | Direct, node-specific caps and floors for the current tick. |
| `narratives` | Active definitions for this tick. The engine expands their kind-based effects in world order. Inactive counters pause. |
| `noise` | Replaces base noise. An active narrative can still add its own ramp. |
| `relaxScale`, `seasonScale` | Multipliers on anchor rates and seasonal offsets. Both default to 1. |
| `relax` | Optional absolute override for every unpinned anchor. Takes precedence over per-kind rates and `relaxScale`. |

Browser history, event toggles, log messages, selection and playback live in
`main.ts`. The core receives the active narratives every tick. A narrative
counter alone cannot tell you whether the story is currently active.

## Change the economy

1. Choose a durable ID for the economic role. Use a separate display name.
   Add the role to [skyrim.ts](../src/data/skyrim.ts) with a kind, approximate
   position, starting score and seasonal profile. The resting score defaults
   to its starting score.
2. Identify the immediate customer or parent. Use `local(child, parent, weight,
   demand)` to tune the two directions separately. `capital` and `village`
   supply the reverse rates for links to holds. Use `e(a, b, sign, weight)`
   for symmetric links. Apply the authored weight once. For example, 0.30
   becomes 0.045 after coupling. Check for a second path crediting the same
   business before adding a direct link to a hold.
3. Add a terrain position in `atlas.ts` and both wide and narrow Metro
   positions in `metro-layout.ts`. A local business needs one entry in
   `locals`. A travel stop needs coordinates in each diagram and membership
   in the relevant corridors. Check labels at province scale and local detail.
4. Add a paired test with the same seed and event size for a primary and a
   secondary business. Check both the settlement and hold. Update the
   [evidence and calibration notes](local-economies.md) when weights change.

The adapter builds `skyrim` from `mapGraph` plus one node per route and one
edge per listed stop. Always pass `skyrim` to the engine. Search, markers,
the ledger, player targets and the world average use `mapGraph`. A nearby
station assignment only affects navigation.

### Other common edits

- **New narrative.** Add a unique ID and effect list in `skyrim.ts`, a short
  description in `main.ts`, and checks for activation, pause and resumption.
- **New seasonal profile.** Define it in `calendar.ts`, register its export ID
  in [export-model.mjs](../scripts/export-model.mjs), update the calendar
  table and add a full-year check. Offsets repeat from the opening date.
- **New route.** Add a stable corridor ID, name, color and ordered stops.
  Add badges and any bends to both diagrams. Keep line numbering consistent
  with the corridor array. The adapter creates its economic links automatically.

## Verification and deployment

| Command | Expected outcome |
|---|---|
| `npm run smoke` | [Headless checks](../scripts/smoke.mjs) cover graph integrity, map positions, replay, directional influence, calendars, narrative effects and recovery. |
| `npm run export:model` | Rebuilds the [reference bundle](skse-port.md#reference-bundle) and verifies serialized replays. |
| `npm run build` | TypeScript checks the application and Vite writes the production site to `dist/`. |
| `npm run preview` | Serves the last production build locally. |

For browser changes, try both map styles at desktop and phone widths.
Select a business, follow a connection in both directions, toggle local
detail, inspect a line, step across winter, switch maps and reset. Verify
that the ledger and inspector show the same score throughout.

The [Pages workflow](../.github/workflows/deploy.yml) runs on pushes to
`main` and manual dispatch. It builds with Node 22, runs the checks and
publishes only `dist/`. The [Vite base path](../vite.config.ts) is
`/faction-economies/`. The reference bundle stays outside the site.
