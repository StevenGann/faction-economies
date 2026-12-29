# Faction Economies Core

Faction Economies Core is the SKSE plugin that runs the daily macroeconomic
simulation for the Faction Economies mod family. It tracks the game calendar,
writes simulation state to the SKSE co-save and reports prosperity for each
economic role. Core keeps its footprint small by leaving changes to merchant
funds, inventory, quests and spawns to optional gameplay plugins.

**Experimental Windows x64 build for Steam Skyrim 1.7.104 with
[SKSE64 2.3.1](https://skse.silverlock.org/).** In-game testing is pending.
Use a separate mod profile and disposable saves.

## What the installer includes

The current FOMOD installs **Faction Economies Core** as its only component.
Core requires both the plugin (`FactionEconomies.dll`) and the economy model
(`FactionEconomies.json`).

Future versions of the same installer will offer gameplay plugins and
compatibility patches for popular mods. If a plugin conflicts with a mod
you use, you can skip that feature and keep Core and unrelated plugins enabled.
When a patch is available, check its requirements to see whether it replaces
the conflicting plugin or works alongside it.

## Try the plugin

Sign in to GitHub, open the latest successful
[SKSE build on main](https://github.com/StevenGann/faction-economies/actions/workflows/skse.yml?query=branch%3Amain)
and select **FactionEconomies-FOMOD-Skyrim-1.7.104** under **Artifacts**.
Older builds labeled `FactionEconomies-diagnostic-1.7.104` contain Core in a
manual installation archive. Use the manual instructions below for those builds.

1. Import the downloaded ZIP directly in Mod Organizer 2 or Vortex and enable
   Core. For manual installation, merge the archive's `Data` folder into
   the Skyrim game folder.
   Verify that both `FactionEconomies.dll` and `FactionEconomies.json` appear in
   `Data/SKSE/Plugins/`. No ESP, Papyrus scripts or Address Library are needed.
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

Each push to `main` builds Core, runs the native tests and packages the
Faction Economies FOMOD. To build locally, use CMake 3.20+, Node 22.18+
on the 22.x line or 24+, and Visual Studio 2022 with the C++ desktop workload.
Run these commands from the repository root.

```powershell
cmake -S . -B build/skse -G "Visual Studio 17 2022" -A x64 -DECONOMIES_SKSE=ON
cmake --build build/skse --config Release --parallel
ctest --test-dir build/skse -C Release --output-on-failure
cmake --install build/skse --config Release --prefix build/package
Compress-Archive -Path build/package/* -DestinationPath build/FactionEconomies-FOMOD-Skyrim-1.7.104.zip -Force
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
