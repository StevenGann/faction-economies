# Faction Economies Core and Skyrim integration

[**Faction Economies Core**](../skse/README.md) is the SKSE simulation host. It links
the portable [C++17 simulation library](../cpp/simulation.hpp), which also
powers the web demo. The library has no Skyrim, SKSE or browser dependencies.
The [Skyrim session](../skse/session.cpp) handles calendar alignment and
save restoration. The [DLL](../skse/plugin.cpp) reads the game clock, handles
SKSE callbacks and writes diagnostics. In-game validation is pending.

## Component responsibilities

Core owns one economy per playthrough. Keeping the calculation separate from
its consequences lets a player change how Skyrim responds to prosperity
without having to replace the simulation.

| Component | Responsibility | Status |
|---|---|---|
| Faction Economies Core | Advance the economy, persist it in the SKSE co-save and report scores and tiers by role ID. | Experimental |
| Faction Economies Merchants | Match vendor chests to roles and use prosperity for leveled inventory and generated gold. | Experimental, opt-in |
| Compatibility patches | Adapt a feature to another mod's records or behavior. Identify the supported mod versions and whether the patch replaces or supplements a plugin. | Planned |

### Reading prosperity from Core

An SKSE plugin can include [core_api.hpp](../skse/core_api.hpp) and register
a listener for `FactionEconomies` during SKSE `PostLoad`. During
`PostPostLoad`, Core sends `apiMessageV1`. Check the payload size and copy
the `ApiV1::readProsperity` function pointer during the callback. Query it
with a stable role ID such as `markarth` and a pointer to a double each time
an effect needs a score. The message payload lives only during dispatch.

The getter returns false for an unknown node, a busy session, or a game
that has no active simulation. Leave the current game action unchanged on
failure. Never cache a previous character's score. The CSV remains a
diagnostic snapshot. This API accepts no transactions or other inputs.

### Merchant integration

[Merchants](../skse/merchants/) resolves plugin names and local IDs at
`DataLoaded` and indexes the merchant container references of loaded vendor
factions. Its [mapping file](../skse/merchants/FactionEconomiesMerchants.json)
uses the Skyrim.esm [container](https://github.com/Mutagen-Modding/Mutagen.Bethesda.FormKeys/blob/release/Mutagen.Bethesda.FormKeys.SkyrimSE/Skyrim/Container.cs)
and [location](https://github.com/Mutagen-Modding/Mutagen.Bethesda.FormKeys/blob/release/Mutagen.Bethesda.FormKeys.SkyrimSE/Skyrim/Location.cs)
IDs. The [patch guide](../skse/README.md#patching-merchants) covers precedence,
exclusions and mods with custom cells.

The plugin reads the [V5 address table](https://github.com/libxse/commonlib-shared/blob/3195ce69e8724f411ddacd0e2194a61f477d2c38/src/REL/IDDB.cpp)
and installs two MinHook detours. During
[`InventoryChanges::InitLeveledItems`](https://github.com/libxse/commonlibsse/blob/583afe45c7f1c51a48efa0ea55cb2971deb5553f/src/RE/I/InventoryChanges.cpp),
a thread-local scope holds one stock calculation per inventory. Nested
inventories get separate scopes. Within a matched scope,
[`TESLeveledList::CalculateCurrentFormList`](https://github.com/libxse/commonlibsse/blob/583afe45c7f1c51a48efa0ea55cb2971deb5553f/src/RE/T/TESLeveledList.cpp)
receives the effective level and can adjust newly appended Gold001 results
once at the outermost roll. Merchants owns no co-save data.

The [native tests](../tests/merchants.cpp) exercise simulated record layouts,
patches, Core state and nested callbacks. Test the actual runtime call path,
structure offsets, inventory reset behavior and coexistence with other hooks
on a separate Skyrim profile before release.

### Adding a module's MCM

Each module owns a separate SkyUI menu. [MCM Helper](https://github.com/Exit-9B/MCM-Helper/wiki/Menu-Layout)
uses the owning plugin name to find the menu definition.

1. Create a unique `config.json` alongside the module, following the
   [Core](../skse/mcm/config.json) and [Merchants](../skse/merchants/config.json)
   examples. Give each control a stable ID. Use
   [GlobalValue](https://github.com/Exit-9B/MCM-Helper/wiki/Setting-Types,-Storage,-and-Persistence#global-values)
   sources with consecutive local FormIDs from `801`. Keep IDs stable
   across releases so older saves retain their meaning.
2. Add the path to [the build list](../skse/mcm/CMakeLists.txt). The
   [.NET 10 generator](../skse/mcm/BuildMenu.cs) creates one ESL-flagged ESP
   per definition, with a start-enabled quest at `800`, a player alias,
   a SEQ file and a float global for each setting. It binds the supplied
   `MCM_ConfigBase` and `SKI_PlayerLoadGameAlias` scripts directly.
   The FOMOD ships neither framework's scripts.
3. Bind a separate [`Menu<N>`](../skse/mcm.hpp) in the DLL at
   `DataLoaded`. Read the current values when applying effects. Handle
   missing plugins and invalid settings with the module's usual defaults.
   Skyrim owns these globals. Core's SKSE co-save schema stays unchanged.
4. Add a selection flag to the gameplay option in the [FOMOD](../skse/fomod/ModuleConfig.xml).
   Install the module's menu folder only when its flag and the MCM flag
   are both on. Extend [the installer tests](../tests/fomod.py) and check
   menu registration, save reloads and behavior in-game.

### Compatibility example

Suppose an overhaul already decides how much gold merchants carry. Core can
still simulate Markarth, and an unrelated plugin can still use its score.
The player would omit the standard merchant plugin. A dedicated patch could
then translate Markarth's prosperity into an input the overhaul understands.
Only one component should scale a merchant's generated gold per restock.

Keep gameplay plugins and patches in this repository and package them in
the shared FOMOD as they become available. For each new option, document
its dependencies, the records or behavior it affects, and what to leave
unselected. Test Core alone, the feature with Core, and the patched setup
with the supported third-party mod. Verify that omitting the feature leaves
the underlying scores and unrelated features intact for identical inputs.

## Native replay

After [setup](../README.md#run-locally), run the following from the repository root.

```sh
npm test
cmake -S . -B build/native -DCMAKE_BUILD_TYPE=Release -DECONOMIES_REPLAY=ON
cmake --build build/native --config Release
ctest --test-dir build/native -C Release --output-on-failure
```

The optional [native reader](../tests/replay.cpp) uses nlohmann/json, fetched by
CMake for the replay and Skyrim adapter. It loads the Wasm export, replays all three scenarios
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

## Skyrim integration roadmap

The first target is Steam 1.7.104 with [SKSE 2.3.1](https://skse.silverlock.org/).
Further runtime support needs a matching clock binding and separate tests.
The [SKSE64 plugin API](https://github.com/ianpatt/skse64/blob/master/skse64/PluginAPI.h)
defines the messaging and serialization interfaces referenced below.

### Current Core behavior

- **World lifetime.** A new game starts fresh. Core clears the session on
  revert, stages a co-save record during loading and activates it only after
  a successful load. A failed load discards staged state.
- **Clock.** Core advances once per crossed date, including waits, sleep and
  fast travel. A first installation starts on the observed date at simulation
  day zero, preserving seasonal phase. Reference runs start with phase zero.
- **Outputs.** Core optionally reports each role's score and tier in
  `FactionEconomies.csv` and exposes scores through the read-only API above.

### Future integrations

- **Game data.** Keep mappings from plugin file and local form ID to economic
  role with the feature or patch that needs them. Resolve forms after
  `kMessage_DataLoaded`. A missing binding should disable only that output.
- **Inputs.** Assign each transaction to its role and destination day once.
  Snapshot quest changes by day so fast-forwarding cannot apply a later
  outcome early. Exclude changes generated by gameplay plugins from player
  transactions.
- **Effects.** Apply each selected feature's changes on the game thread.
  Repeated observations of the same state should leave the same result.
  Document who controls each effect when a patch is active.

### Save data and migration

Core's [versioned record](../skse/README.md#runtime-boundary) stores the
model revision, origin date, elapsed simulation days, scores keyed by role
ID, RNG state and narrative counters. The origin and elapsed days determine
the last processed date and seasonal phase. When support for dated inputs
and configurable scenarios arrives, the save will also need active narrative
IDs, settings and pending inputs. The reference checkpoints use an external
schedule.

Validate an entire record before replacing live state. On a compatible graph
update, retain scores by ID, initialize new roles from their authored values
and explicitly handle removed or renamed IDs. Changing node order or count
can change future random draws. Keep replay comparisons tied to a specific
graph revision. Test two different saves in succession, a failed load, a
save during an active narrative and a save with an unapplied transaction.

### Open integration questions

- Which additional Skyrim runtimes and distribution channels should be supported?
- Which custom merchant systems need integrations beyond the chest and
  location rules? Which quests bind to each role?
- How much activity should a transaction generate? How should repeated resale
  and inventory resets be handled?
- Which tiers should drive future features such as spawns, and how will
  those changes coexist with other mods?

The [dependency review](skyrim-dependencies.md) covers open political,
military and quest-specific choices. Preserve the reference behavior while
validating the port so gameplay changes can be measured separately.
