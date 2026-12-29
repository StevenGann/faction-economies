# Developing Faction Economies

Start with the [local setup and silver shortage experiment](../README.md#run-locally).
The browser and Node load the same WebAssembly module. Native hosts link the
same C++ simulation as a static library. [Faction Economies Core](../skse/README.md)
is the Skyrim host. See [component responsibilities](skse-port.md#component-responsibilities)
when deciding where to add a gameplay effect or compatibility patch.

## Where changes belong

| Files | Responsibility |
|---|---|
| [types.ts](../src/core/types.ts) | Data contracts for the graph, events, narrative pressures and daily state |
| [simulation.hpp](../cpp/simulation.hpp) and [simulation.cpp](../cpp/simulation.cpp) | Game-independent C++ API, daily tick, Mulberry32, seasonal targets, tiers and snapshots |
| [web.cpp](../cpp/web.cpp) and [engine.ts](../src/core/engine.ts) | Emscripten bindings and typed JavaScript API |
| [CMakeLists.txt](../CMakeLists.txt) | Native and WebAssembly targets and CTest registration |
| [plugin.cpp](../skse/plugin.cpp) and [session.cpp](../skse/session.cpp) | Faction Economies Core, including the clock, SKSE callbacks, co-save and diagnostics |
| [core_api.hpp](../skse/core_api.hpp) | Read-only prosperity queries for other SKSE plugins |
| [merchants/](../skse/merchants/) | Vendor discovery, patch loading, leveled stock and gold scaling |
| [mcm/](../skse/mcm/) and [mcm.hpp](../skse/mcm.hpp) | Generate the menu ESPs and look up their per-save settings |
| [skyrim-model.mjs](../scripts/skyrim-model.mjs) and [export-skse.mjs](../scripts/export-skse.mjs) | Shared world inputs and the model packaged with Core |
| [skse/CMakeLists.txt](../skse/CMakeLists.txt) and [ModuleConfig.xml](../skse/fomod/ModuleConfig.xml) | Windows build, archive contents and FOMOD installation paths |
| [skyrim.ts](../src/data/skyrim.ts) | Role IDs, starting scores, weights, narrative definitions and defaults |
| [calendar.ts](../src/data/calendar.ts) | Skyrim dates, seasons and repeating target adjustments |
| [corridors.ts](../src/data/corridors.ts) | The seven routes, their actual stops and nearby stations for navigation |
| [main.ts](../src/main.ts) | Browser session, controls, time advancement, history, ledger and dialogs |
| [ui.ts](../src/ui.ts) | Shared names, icons, regional context and incoming connection rates |
| [atlas.ts](../src/atlas.ts) | Map interaction, terrain placement, detail layers and label layout |
| [metro.ts](../src/metro.ts) and [metro-layout.ts](../src/data/metro-layout.ts) | Shared line selection and stop lists, Metro geometry and compact layouts |
| [index.html](../index.html), [style.css](../src/style.css), [metro.css](../src/metro.css) | Page structure, default theme and Metro overrides |

## Run the model without a browser

### Native C++

Link the `faction_economies` CMake target from a host project using
`add_subdirectory(path/to/faction-economies)`. Only the C++ standard library
is required. The host supplies role IDs, arbitrary kind names, edges, tuning,
repeating offsets and daily inputs. See [the isolated test](../tests/simulation.cpp)
for a small world and [the replay reader](../tests/replay.cpp) for loading
Skyrim's exported data. A host can use the public API directly.

```cpp
#include "simulation.hpp"

void advance(economies::World world) {
    economies::Simulation sim(world, 20261228);
    economies::Inputs today;
    today.events.push_back({"cidhna_mine", -20});
    sim.tick(today);
    auto save = sim.snapshot();
    sim.tick();        // the event is not repeated
    sim.restore(save); // resume at the end of day one
    double score = sim.value("markarth");
    const auto& tier = economies::tierOf(score);
}
```

One instance owns one run. Pass events once and resupply active narrative
definitions in a consistent order each day. Map game time, persistence and
game-specific actions in the adapter. For example, a different game's calendar
can supply a shorter cycle of offsets without modifying the tick.

### Node and WebAssembly

After `npm run build:wasm`, save this as `example.mjs` at the repository root
and run `node example.mjs`.

```js
import { Simulation, tierOf } from "./src/core/engine.ts";
import { DEFAULT_SEED, skyrim } from "./src/data/skyrim.ts";
import { dateLabel } from "./src/data/calendar.ts";

const sim = new Simulation(skyrim, DEFAULT_SEED);
try {
  let state = sim.tick({ events: [{ node: "cidhna_mine", delta: -20 }] });
  while (state.day < 30) state = sim.tick({});
  const { markarth, hold_reach } = state.values;
  console.log(dateLabel(state.day), markarth, tierOf(markarth).key, hold_reach);
} finally {
  sim.delete();
}
```

Expect Markarth near 40.3283 (steady) and the Reach near 43.3283. For a
control, call `sim.reset(DEFAULT_SEED)` before disposal and repeat without
the event.

### State and inputs

`new Simulation(world, seed)` copies the graph into WebAssembly. The JS
`tick(options)` advances that instance and returns a plain snapshot. Use
`snapshot()` to read without advancing, `restore(snapshot)` to resume and
`reset(seed)` to restart. Call `delete()` when finished with a session.

| Input | Lifetime and behavior |
|---|---|
| `WorldSpec` | Ordered node and edge definitions plus baseline noise and relaxation. Treat these as read-only during a run. |
| `SimState` | Last completed day, values by role ID, cumulative active ticks by narrative ID and unsigned Mulberry32 `rngState`. |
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
| `npm run build:wasm` | Emscripten builds the ES module and Wasm binary in `build/wasm/`. The web and headless commands rebuild these incrementally. |
| `npm run smoke` | [Headless Wasm checks](../scripts/smoke.mjs) cover graph integrity, map positions, replay, directional influence, calendars, narrative effects and recovery. |
| `npm run export:model` | Rebuilds the [reference bundle](skse-port.md#reference-bundle) and verifies serialized replays. |
| `npm test` | Runs both headless commands and compares all exported checkpoints to [pre-port results](../tests/reference.mjs). |
| `npm run build` | Compiles Wasm, checks TypeScript and writes the production site to `dist/`. |
| `npm run preview` | Serves the last production build locally. |
| `npm run test:browser` | Starts a preview of the last build and checks Wasm loading, shocks, time controls, map changes and reset in Chromium. Install the browser once with `npx playwright-core install --only-shell chromium`. |

The [reference hashes](../tests/reference.mjs) cover each scenario's entire
checkpoint array, including dates, scores and RNG states. For intentional
tuning changes, compare exports before and after the change, review the
balance impact and update the affected hashes using the test's reported
actual values. Run the [native replay](skse-port.md#native-replay) too.

The [Windows workflow](../.github/workflows/skse.yml) builds both plugins,
runs the [Skyrim session tests](../tests/skyrim.cpp) and exercises
[merchant matching and restocks](../tests/merchants.cpp) with simulated
engine callbacks. The [MCM tests](../tests/mcm.cpp) cover separate light
plugin slots, live tuning, patch precedence and fallback values. GitHub
packages `build/package/` as a single ZIP with `fomod/`, `Data/`,
`Merchants/` and `Menus/` at the root. See the
[build guide](../skse/README.md#build) for local commands.

The [installer check](../tests/fomod.py) verifies all four combinations of
Merchants and menus. Extend it for new plugins and patches. Keep the required
Core files separate from optional files so unselected features stay out of
the installation.

The [Pages workflow](../.github/workflows/deploy.yml) tests pull requests to
`main`, pushes to `main` and manual runs. Pushes to `main` and manual runs
publish only `dist/` after all checks pass. Select GitHub Actions as the
repository's Pages source. Vite resolves the generated loader's Wasm URL
under the [configured base](../vite.config.ts) `/faction-economies/`. The
native executable, SDK, tests and reference data stay outside the site.
