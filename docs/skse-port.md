# Porting the simulation to SKSE

The [C++17 core](../cpp/simulation.hpp) builds as a native library and as
WebAssembly for the browser and headless tools. The core has no Skyrim, SKSE
or browser dependencies. A future SKSE adapter can link `faction_economies`
and supply world data and daily inputs through the [native API](development.md#native-c).
The first in-game milestone is read-only reporting of day, role ID, score
and tier. Add world changes after timekeeping and save restoration work.

## Native replay

After [setup](../README.md#run-locally), run the following from the repository root.

```sh
npm test
cmake -S . -B build/native -DCMAKE_BUILD_TYPE=Release -DECONOMIES_REPLAY=ON
cmake --build build/native --config Release
ctest --test-dir build/native -C Release --output-on-failure
```

The optional [native reader](../tests/replay.cpp) uses nlohmann/json, fetched by
CMake for this test only. It loads the Wasm export, replays all three scenarios
and compares uninterrupted and restored runs at every checkpoint. Run the
`replay` executable directly with another format-1 file to compare against
a saved revision. Configure with `-DECONOMIES_REPLAY=OFF` to run just the
standalone library tests without an export.

## Reference bundle

[The exporter](../scripts/export-model.mjs) writes
`artifacts/skyrim-reference.json`. It uses no timestamps, rebuilds the world
from serialized JSON and verifies every checkpoint by resuming from the
preceding one. Regenerating replaces the local file. Retain a copy alongside
the source revision used to produce it. The file is excluded from
Git and the Pages deployment.

### Format 1

| Field | Interpretation |
|---|---|
| `formatVersion` | Layout of this reference file. Track tuning revisions and save record versions separately. |
| `seed` | Initial unsigned 32-bit Mulberry32 state for each scenario. |
| `world.nodes` | Ordered array of 97 roles. Each has a stable string ID, name, kind, starting prosperity, resting target, profile key, map coordinates and optional `pinned` flag. Coordinates have no effect on the tick. |
| `world.edges` | Ordered array of 162 links. Endpoints `a` and `b` are IDs. The fractions already include the coupling factor. |
| `world.noise`, `world.relax`, `world.relaxByKind` | Default noise amplitude, fallback anchor rate and per-kind overrides. |
| `calendar` | Opening date, months in calendar order, weekdays and year length. Day zero is Sundas, 17 Last Seed, 4E 201. |
| `profiles` | Resolve each node's `profile` here. The 365 `offsets` entries start on the opening date. `bySeason` describes the same adjustments for display. |
| `tiers` | First entry whose inclusive `max` covers the full-precision score wins. |
| `narratives` | Ordered definitions, including pressure targets, rates and optional daily noise increments. |
| `routes` | Itineraries for reference. All seven route nodes and 34 stop links are already in `world`. Generating them again would duplicate their influence. |
| `scenarios` | Independent input schedules and expected results. Each checkpoint has `state`, `rngState` and `date`. |

Use an ID-to-index table for lookups. Iterate the exported arrays in their
original order. Indexes can change as the model grows, so use IDs for
long-lived data. Reject duplicate IDs, unknown endpoints, unknown profiles,
invalid rates and nonfinite inputs before starting a run.

### Replay protocol

Start each scenario from the exported seed, day zero, authored scores and
empty narrative counters. The reference scenarios use default settings.

| Scenario | What it tests |
|---|---|
| `baseline` | Noise, seasonal changes, trade, predation, pinned sources and the New Year |
| `silver` | A single −20 event at `cidhna_mine` on day 1. Markarth reacts on day 1 and the Reach on day 2. |
| `campaign` | Multiple events, overlapping narratives, pressure on a whole kind and a paused and resumed noise ramp |

For each destination day, select events with that exact `day`. Activate
each narrative once if any matching window includes the day. Both `from`
and `through` are inclusive. Visit active narratives in definition order.
Skip the event and narrative pass on day zero.

Compare all 97 scores by ID at each of the 13 checkpoints. Compare dates,
day counts, narrative counters and RNG state exactly. Start with an absolute
tolerance of 1e−9 points for binary64 scores. Diagnose the first mismatch
before widening the tolerance. As a second test, load the day 75 checkpoint,
resume on day 76 and replay through day 365. The first resumed day enters
winter and applies the dock event exactly once in `campaign`.

Useful checks for the current graph and seed 20261228 follow. Use the JSON
values at full precision for the actual comparison.

| Scenario | Day | Markarth | The Reach | RNG state after the tick |
|---|---:|---:|---:|---:|
| baseline | 1 | 48.178035 | 45.814786 | 2220321623 |
| silver | 1 | 47.287035 | 45.814786 | 2220321623 |
| baseline | 30 | 44.984668 | 44.703644 | 1597563638 |
| silver | 30 | 40.328293 | 43.328327 | 1597563638 |
| campaign | 365 | 37.926000 | 47.850774 | 4178388347 |

## Daily tick contract

See [simulation.cpp](../cpp/simulation.cpp). Use binary64 for scores, targets,
rates and accumulated deltas. Keep one working array and a separate array
of edge deltas. Clear the deltas before every edge pass.

1. Copy the previous scores. For each active narrative add
   `noisePerDay × previouslyActiveDays` to the noise ramp, then increment
   its counter. A newly active narrative contributes zero extra noise on
   its first tick. Deactivation preserves its counter.
2. Add each event's delta to its unpinned recipient. Apply direct pressures,
   then active narrative effects. Expand kind selectors in node order.
   A cap acts only above its target and a floor only below it. In either
   case use `target + (value − target) × (1 − rate)`.
3. For each unpinned node draw one random number, even at zero noise.
   Add `(2 × draw − 1) × (baseNoise + ramp)`. Use the destination day
   to index `offsets[day % 365]`. Clamp the adjusted resting target to
   0–100 and add `(target − value) × anchor` to the score. Pinned nodes
   keep their authored scores and consume no draws.
4. Compute every link from the same post-anchor scores. No edge sees the
   effects of another edge during the same day.

   ```text
   gap = sign × (value[a] − value[b])
   if a is movable: delta[a] -= gap × (reverseStrength if present else strength)
   if b is movable: delta[b] += gap × strength
   ```

5. Add the accumulated deltas, clamp scores to 0–100, and advance the day
   once. Assign tiers from the unrounded scores. Keep the [model settings](development.md#state-and-inputs)
   with the session if overrides are enabled.

### Random stream

The current graph consumes 95 draws per day. Draw once per unpinned node
in array order, including the routes. [Mulberry32](../cpp/simulation.cpp)
updates its persistent unsigned state before mixing a temporary value.
All additions and multiplications wrap modulo 2³² and right shifts are
logical. `Simulation::snapshot()` includes this state as `rngState`.

With the default seed the first three output words before division are
2689133266, 1737380206 and 631434864. Save the mutated `state` variable.
The mixed output word cannot substitute for the generator state.

## Proposed Skyrim integration

These are design recommendations. No runtime, address library, game forms
or plugin framework has been selected. Match the target executable to the
[official SKSE builds](https://skse.silverlock.org/) before starting integration.
The [SKSE64 plugin API](https://github.com/ianpatt/skse64/blob/master/skse64/PluginAPI.h)
defines the messaging and serialization interfaces referenced below.

| Boundary | Adapter responsibility |
|---|---|
| Game data | Resolve configured form bindings after `kMessage_DataLoaded`. Keep the mapping from plugin file and local form ID to economic role separate from the graph. Log missing bindings and leave the affected game output disabled. |
| World lifetime | Clear per-save state on revert. Establish a fresh session for a new game. Stage loaded state until a successful `kMessage_PostLoadGame`. Discard a failed load's staged state. |
| Clock | Track the last processed game date. Queue exactly one tick per crossed day, including waits, sleep and fast travel. Repeated observations of the same date do nothing. Load an earlier save by restoring its own clock and RNG. |
| Inputs | Assign each transaction to its economic role and destination day once. Snapshot quest changes by day so fast-forwarding cannot apply a future quest result to earlier days. Keep the point conversion configurable. |
| Outputs | Begin with diagnostic scores and tiers. Apply later merchant or population changes on the game thread, idempotently. Exclude changes made by the mod from player transaction inputs. |
| Persistence | Use the SKSE serialization save, load and revert callbacks with versioned records. If a record contains saved runtime form IDs, use the serialization interface's form resolution support when loading. |

For a mid-playthrough installation, establish the current game date as
the first observed date. Preserve its calendar phase separately from the
count of simulated days. Avoid fabricating a history of trades or quests.
For the reference scenarios the phase offset is always zero.

### Save data and migration

Record the schema and model revision, processed game date, elapsed simulation
day, calendar phase, scores keyed by node ID, RNG state, active narrative
IDs, cumulative narrative counters, settings and pending dated inputs.
The exported checkpoints rely on an external schedule. A real save needs
the active flags and pending inputs as well.

Validate an entire record before replacing live state. On a compatible graph
update, retain scores by ID, initialize new roles from their authored values
and explicitly handle removed or renamed IDs. Changing node order or count
can change future random draws. Keep replay comparisons tied to a specific
graph revision. Test two different saves in succession, a failed load, a
save during an active narrative and a save with an unapplied transaction.

### Decisions before enabling gameplay effects

- Which Skyrim runtimes and distribution channels will the first build support?
- Which containers, locations and quests bind to each role? How should alternate
  shopkeepers and added merchants inherit those bindings?
- How much activity should a transaction generate? How should repeated resale
  and inventory resets be handled?
- Which tiers change merchant funds, inventory or spawns, and how will changes
  coexist with other mods?

The [dependency review](skyrim-dependencies.md) covers open political,
military and quest-specific choices. Preserve the reference behavior while
validating the port so gameplay changes can be measured separately.
