# Faction Economies for Skyrim

Faction Economies Core is the SKSE plugin that runs the daily macroeconomic
simulation for the Faction Economies mod family. It tracks the game calendar,
writes simulation state to the SKSE co-save and reports prosperity for each
economic role. Core keeps its footprint small by leaving changes to merchant
funds, inventory, quests and spawns to optional gameplay plugins.

**Experimental Windows x64 build for Steam Skyrim 1.7.104 with
[SKSE64 2.3.1](https://skse.silverlock.org/).** In-game testing is pending.
Use a separate mod profile and disposable saves.

## What the installer includes

| Component | Files under `Data/SKSE/Plugins/` | Requirements |
|---|---|---|
| Faction Economies Core (required) | `FactionEconomies.dll`, `FactionEconomies.json` | SKSE64 |
| Faction Economies Merchants (optional) | `FactionEconomiesMerchants.dll`, `FactionEconomiesMerchants.json` | Core and [Address Library for SKSE Plugins](https://www.nexusmods.com/skyrimspecialedition/mods/32444) for Steam 1.7.104 |

Leave Merchants unchecked to run the simulation alone. Both DLLs can run
without the optional menu plugins. Install prerequisites separately.

## Mod Configuration Menus

Install [SkyUI](https://www.nexusmods.com/skyrimspecialedition/mods/12604)
and [MCM Helper](https://www.nexusmods.com/skyrimspecialedition/mods/53000)
for your game version, along with their prerequisites. Select **Mod
Configuration Menus** in the FOMOD. Enable the included ESL-flagged ESPs
in your mod manager. Start through SKSE, allow time for SkyUI to register
the menus, then open **System → Mod Configuration**.

| Menu | Controls | When changes apply |
|---|---|---|
| Faction Economies Core | Seasonal effects, recovery rate, random fluctuations | Next simulated day |
| Faction Economies Core | Write daily CSV | Next calendar check |
| Faction Economies Merchants | Gold scaling, stock level, match by location | Next inventory generation |
| Faction Economies Merchants | Log restocks | Next restock |

Core sliders range from 0% to 200%. At 100% they use the model's baseline.
Setting recovery to zero stops the pull toward the target. Trade and other
pressures continue. Turning off the CSV leaves the simulation running.

The three merchant rules default to **Config**, which follows the merged
JSON settings and patches. **Enabled** and **Disabled** override one rule
for the current save. Explicit vendor exclusions still apply. Changing
settings never forces a restock or rewrites a patch file.

**Core alone** gets `FactionEconomiesCoreMCM.esp`. Selecting Merchants
also installs `FactionEconomiesMerchantsMCM.esp` and its own menu. For
manual installation, merge the contents of each applicable folder under
`Menus/` into `Data/`, including the ESP, `SEQ/` and `MCM/Config/`.
Keep the original filenames. If you skip menus, omit those folders.

Check for `Core MCM ready` and, if selected, `Merchants MCM ready` in the
respective SKSE logs. These messages confirm the DLLs found the settings.
To test registration and persistence, change a slider, disable merchant
gold scaling, save and reload. Check both menus and the next restock log.
Use a separate profile and disposable saves when changing installed ESPs.

## Try the plugin

Sign in to GitHub, open the latest successful
[SKSE build on main](https://github.com/StevenGann/faction-economies/actions/workflows/skse.yml?query=branch%3Amain)
and select **FactionEconomies-FOMOD-Skyrim-1.7.104** under **Artifacts**.
Older builds labeled `FactionEconomies-diagnostic-1.7.104` contain Core in a
manual installation archive. Use the manual instructions below for those builds.

1. Import the ZIP in Mod Organizer 2 or Vortex. Choose Merchants and
   [menus](#mod-configuration-menus) independently. For manual installation, merge the archive's `Data` folder
   into the Skyrim game folder. For Merchants, also copy the contents of
   `Merchants/SKSE/Plugins/` into `Data/SKSE/Plugins/`. Verify the files
   in the table above. When switching back to Core alone, remove both
   Merchants files from the active profile.
2. Launch through SKSE. Check `Documents/My Games/Skyrim Special Edition/SKSE/FactionEconomies.log`
   for the readiness message. Load a save or start a game.
3. With CSV output enabled, inspect `FactionEconomies.csv` beside the log. It shows the latest scores
   and tiers for all 97 economies, including the seven routes. The calendar
   column counts days from 1 Morning Star of year zero. Simulation day zero
   is the first date observed in this playthrough.
4. Wait across midnight, sleep, and fast travel. Allow a few seconds after
   each step. Each crossed date should advance the simulation once. Starting
   on 17 Last Seed, 4E 201 with default settings should give Markarth about
   48.178 on day one.
5. Save, advance several days, and reload the earlier save. Check that the
   scores and day return, then advance again to verify repeatability. Try a
   second character and check that no scores carry over.

Core samples the date every two seconds on a game-thread Windows timer.
It processes up to 365 missed days per sample. A first install uses authored
starting values and the current season. A backwards clock observation does
nothing. A successful save load can move time backwards by restoring its
own state. A failed load or invalid record disables the run until a new game
or a successful load. The report is a snapshot and may still show the last
successful observation when a run is inactive.

## Merchant restocks

When Skyrim generates leveled inventory for a matched merchant chest,
Merchants reads the node's current score from Core. A score below 1 counts
as 1. The score rounded to the nearest integer replaces the player level
for the chest's leveled lists. Skyrim still chooses the items. The gold
multiplier uses the unrounded score and rises exponentially from 0.1× at
1 prosperity to 1× at 50 and 10× at 100. Each generated stack rounds to
whole coins. Positive stacks stay within 1–65,535.

| Prosperity | Stock level | Gold multiplier | Gold from a 1,000-coin roll |
|---|---:|---:|---:|
| 1 | 1 | 0.1× | 100 |
| 25 | 25 | 0.309× | 309 |
| 50 | 50 | 1× | 1,000 |
| 75 | 75 | 3.162× | 3,162 |
| 100 | 100 | 10× | 10,000 |

Merchants leaves existing stock, fixed gold, scripted awards, barter prices,
the player's level and shared list records alone. It never forces a reset.
Changing a score or installing a patch takes effect at the next generation
of stock. If the economy is unavailable, Skyrim generates stock normally.

### Check a shop in-game

1. Look for `Enabled merchant restocks` in `FactionEconomiesMerchants.log`
   beside Core's log. If startup fails, check for the matching
   `versionlib-1-7-104-0.bin` under `Data/SKSE/Plugins/` and confirm Core
   and Merchants came from the same build.
2. On a test save, let Core create its CSV. Visit a shop with fresh stock.
   Compare its log entry with that day's CSV. At the starting score of 48,
   Belethor should use level 48 and a 1,000-coin roll would become 910.
   The log reports the reference ID, node, effective level, list roll count
   and generated gold before and after scaling. These counts cover generated
   items only. A zero roll count means no list calculation was observed.
3. Trade, close barter and reopen it. Check that spent gold stays spent.
   Wait for a normal restock and compare the next entry. Test a mod-added
   vendor and a nearby ordinary chest as controls. Repeat with Merchants
   disabled on a fresh copy of the save.

## Patching Merchants

Merchants ships with 116 mapped Skyrim container records and 45 mapped
locations. For each vendor faction loaded at startup, it records the
merchant chest. A new vendor with a chest in a known location can therefore
work automatically. A generic loot chest in the same room does not qualify.
Merchants uses the chest's location, which can differ from the shopkeeper's.
Custom holding cells, script-only vendors and shops without a recognized
location may need a patch. A vendor that bypasses leveled inventory entirely
needs a separate integration.

To add a patch, put a uniquely named JSON file such as `50-MoreShops.json`
in `Data/SKSE/Plugins/FactionEconomiesMerchants/`. Create the folder if
needed. Restart Skyrim after changes. Keep the bundled JSON intact.
This example assigns one placed chest from a hypothetical mod to Whiterun.

```json
{
  "references": [
    { "plugin": "MoreShops.esp", "form": "001002", "node": "whiterun" }
  ]
}
```

Use the originating plugin's filename and hexadecimal **local** FormID
from xEdit. For example, runtime ID `08001002` in slot `08` becomes
`001002`. A light plugin ID such as `FE012ABC` becomes `ABC`. Merchants
resolves full and light slots at startup. Omit `plugin` only for
`Skyrim.esm`. Copy a node ID from the `id` column of `FactionEconomies.csv`.
The bundled `editorID` labels are optional notes.

Use one or more of these arrays in a patch. The first matching kind wins.

| Priority | Key | Record to identify |
|---|---|---|
| 1 | `references` | One placed chest (REFR), useful if several shops use the same base |
| 2 | `factions` | A vendor faction (FACT) with a merchant container |
| 3 | `containers` | Every instance of a chest base (CONT). Use a dedicated merchant base only. |
| 4 | `locations` | Nearest mapped location (LCTN) of a registered vendor chest, checking parents up to 32 levels |

Use `"node": null` to exclude a match and block lower priorities. For a
shared chest use a reference override so every shopkeeper uses one economy.
Files load in filename order after the bundled configuration. Later files
win for the same key and record. Missing plugins are skipped. A malformed
patch or duplicate within one array is logged and skipped as a unit.
An unknown node leaves the matched chest unchanged. Look for `unmapped`,
`excluded` or `unavailable` in the log when troubleshooting.

Three global switches default to `true`. Use `{"scaleGold": false}` in a
patch to keep another mod's gold rules, `{"levelStock": false}` to preserve
the game's level input, or `{"autoDetect": false}` to disable location
matching while keeping explicit chest and faction rules. If another mod
replaces the same engine functions, leave Merchants unchecked until a
compatible integration is available.

## Build

Each push to `main` builds both DLLs, runs the native tests and packages the
Faction Economies FOMOD. To build locally, use CMake 3.20+, Node 22.18+
on the 22.x line or 24+, the .NET 10 SDK and Visual Studio 2022 with the
C++ desktop workload.
Run these commands from the repository root.

```powershell
cmake -S . -B build/skse -G "Visual Studio 17 2022" -A x64 -DECONOMIES_SKSE=ON
cmake --build build/skse --config Release --parallel
ctest --test-dir build/skse -C Release --output-on-failure
cmake --install build/skse --config Release --prefix build/package
Compress-Archive -Path build/package/* -DestinationPath build/FactionEconomies-FOMOD-Skyrim-1.7.104.zip -Force
```

On Linux, omit the Visual Studio generator and architecture arguments to
test the session and merchant logic without the DLLs. CMake fetches
nlohmann/json and, for Windows, the pinned SKSE headers and MinHook.
Node generates the model from the same Skyrim data as the web app.
The Windows build uses Mutagen via NuGet to generate and verify the two
menu plugins. No Creation Kit, Papyrus compiler or game installation is
needed to build them.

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
