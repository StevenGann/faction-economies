# Faction Economies diagnostic plugin

Experimental Windows x64 build for **Steam Skyrim 1.7.104 with
[SKSE64 2.3.1](https://skse.silverlock.org/)**. In-game testing is pending.
Use a separate mod profile and disposable saves. This plugin writes a record
to the SKSE co-save. It has no merchant, inventory, quest or spawn effects.

## Try the plugin

1. Install the contents of the packaged `Data` folder as a mod. Check for
   both `Data/SKSE/Plugins/FactionEconomies.dll` and `FactionEconomies.json`
   in the same directory. No ESP, Papyrus scripts or Address Library are needed.
2. Launch through SKSE. Check `Documents/My Games/Skyrim Special Edition/SKSE/FactionEconomies.log`
   for the readiness message. Load a save or start a game.
3. Inspect `FactionEconomies.csv` beside the log. It shows the latest scores
   and tiers for all 97 economies, including the seven routes. The calendar
   column counts days from 1 Morning Star of year zero. Simulation day zero
   is the first date observed in this playthrough.
4. Wait across midnight, sleep, and fast travel. Allow a few seconds after
   each step. Each crossed date should advance the simulation once. Starting
   on 17 Last Seed, 4E 201 should give Markarth about 48.178 on day one.
5. Save, advance several days, and reload the earlier save. Check that the
   scores and day return, then advance again to verify repeatability. Try a
   second character and check that no scores carry over.

The plugin samples the date every two seconds on a game-thread Windows timer.
It processes up to 365 missed days per sample. A first install uses authored
starting values and the current season. A backwards clock observation does
nothing. A successful save load can move time backwards by restoring its
own state. A failed load or invalid record disables the run until a new game
or a successful load. The report is a snapshot and may still show the last
successful observation when a run is inactive.

## Build

From the repository root, use CMake 3.20+, Node 22.18+ on the 22.x line
or 24+, and Visual Studio 2022 with the C++ desktop workload.

```powershell
cmake -S . -B build/skse -G "Visual Studio 17 2022" -A x64 -DECONOMIES_SKSE=ON
cmake --build build/skse --config Release --parallel
ctest --test-dir build/skse -C Release --output-on-failure
cmake --install build/skse --config Release --prefix build/package
```

On Linux, omit the Visual Studio generator and architecture arguments to
build and test the session without a DLL. CMake fetches nlohmann/json and,
for Windows, the pinned SKSE headers. Node generates the model from the
same Skyrim data as the web app. No Emscripten or npm install is needed.

## Runtime boundary

The version gate, game form layout and lookup are specific to this build.
Review the [SDK form lookup](https://github.com/ianpatt/skse64/blob/v2.3.1/skse64/GameForms.cpp),
[form layout](https://github.com/ianpatt/skse64/blob/v2.3.1/skse64/GameForms.h)
and [Skyrim globals](https://github.com/Mutagen-Modding/Mutagen.Bethesda.FormKeys/blob/release/Mutagen.Bethesda.FormKeys.SkyrimSE/Skyrim/Global.cs)
before porting. Changing only the version gate risks crashing the game.

The SKSE serialization ID is `0x4645434F`, record type `0x53494D53`, schema 1.
The record stores the model revision, origin date, elapsed days, RNG state,
scores by ID and narrative counters. The last completed date is origin plus
elapsed days. A loaded record stays inactive until SKSE reports success.
The current build runs the baseline scenario only. Future changes to the
model or record layout require a compatibility and migration decision.
