# Faction Economies

[Open the web prototype](https://stevengann.com/faction-economies/) · [Model](docs/design.md) · [Local economies](docs/local-economies.md) · [Development](docs/development.md) · [SKSE port](docs/skse-port.md)

Faction Economies simulates how changes in one Skyrim business spread to its
settlement, hold and trading partners. Each economy has a **prosperity score
from 0 to 100**. A day of player activity, quest effects, seasonal
demand and random variation changes those scores. Trade spreads the effect
through the network.

The [C++17 library](cpp/simulation.hpp) runs the simulation. GitHub Actions
compiles it to WebAssembly for the interactive demo. The browser supplies the
Skyrim graph, calendar and controls, then displays the results of each C++
tick. Native hosts can link the same library without a browser or game SDK.
The experimental [SKSE plugin](skse/README.md) follows the game calendar,
reports scores and saves simulation state in the SKSE co-save. Quest inputs
and changes to merchants or other gameplay are still planned.

## Run locally

For the **native library and tests**, use CMake 3.20+ and a C++17 compiler.

```sh
cmake -S . -B build/native -DCMAKE_BUILD_TYPE=Release
cmake --build build/native --config Release
ctest --test-dir build/native -C Release --output-on-failure
```

For the **interactive demo and Node tools**, use CMake, a build tool such as
Make or Ninja, Python 3, Node.js 22.18+ on the 22.x line or 24+, and npm.
Install the [Emscripten SDK](https://github.com/emscripten-core/emsdk) once.
These Bash commands use the same version as CI and start from the repository root.

```sh
git clone --depth 1 --branch 4.0.15 https://github.com/emscripten-core/emsdk.git build/emsdk
build/emsdk/emsdk install 4.0.15
build/emsdk/emsdk activate 4.0.15
source build/emsdk/emsdk_env.sh
npm ci
npm test
npm run dev
```

Source `build/emsdk/emsdk_env.sh` again in each new shell. Open the address
Vite prints, including `/faction-economies/`. Restart `npm run dev` after C++
edits to recompile. TypeScript changes use Vite's normal live reload.
`npm run build` compiles WebAssembly, type-checks the app and bundles the site
in `dist/`. Use `npm run preview` to serve it locally. See the
[verification guide](docs/development.md#verification-and-deployment) for
native replay and browser tests.

## Try a silver shortage

1. Start a fresh run. Search for **Cidhna Mine**, open **Player activity** and
   enter `-20`. Applying the change advances one day.
2. Follow **Markarth** in Connections. Its incoming rate from the mine is 4.5%
   of their prosperity gap per day. The mine responds to Markarth at 0.9%.
3. Advance another 29 days using four seven-day steps and one single day.
   Read Markarth and the Reach in the ledger.
4. Reset, advance 30 days in one step and compare. With the default seed,
   Markarth is about **4.66 points lower** in the mining run and the Reach is
   **1.38 points lower**. Reset restores the same random sequence.

See [first-year experiments](docs/local-economies.md#first-year-experiments)
for comparisons across all nine holds.

## What you can do on the page

- **World Map** and **Metro** show the same economies on terrain or a transit diagram.
  Switch styles while keeping the selected economy, inspector tab, zoom, layers and run.
  Drag to pan, pinch or scroll to zoom, and toggle **Prosperity** to see live scores.
- **Layers** controls place names, travel lines and economic connections independently.
  At province scale, capitals represent their holds' trade links. Zoom in or enable
  **Local detail** to see the 90 mapped economies and their 128 direct links. Dashed lines show
  trade and red dashes show predation.
- **Routes** lists the travel lines serving the selected economy. Select one of the
  seven numbered lines to see its stops in order and their mean prosperity.
  On small screens, tap the highlighted line's name to open the stop list.
- **Search** with `/` or select a marker to see prosperity, follow connections and
  chart up to a year of history. The **Ledger** filters by kind and sorts by name,
  prosperity or change over the last seven days.
- **Connections** ranks each neighbor by its daily influence on the selected economy.
  Compare Cidhna Mine and Arnleif and Sons in Markarth, or follow the supply chain
  from Goldenglow Estate through Black-Briar Meadery to Riften.
- **Advance time** in steps of 1, 7, 30 or 365 days, or play one day per second.
  Opening a dialog pauses playback. Balance is evaluated over the first in-game year.
- **Calendar** starts on [Sundas, 17 Last Seed, 4E 201](https://en.uesp.net/wiki/Skyrim:Calendar).
  Select the date to see seasonal targets or jump to the next season. Farms benefit
  from spring and autumn harvests, alchemists from winter demand, and other local
  economies from warmer weather. History shows the seasons behind the score.
- **Player activity** changes a selected economy and advances one day. Try adding six
  points to Belethor's General Goods. The Legion and Thalmor are fixed sources.
- **Events** toggle ongoing effects such as famine in the Reach or restoration of the
  Thieves Guild. Check the activity log for event toggles and player actions.
- **Model settings** control daily noise, anchor strength and seasonal strength.
  Set seasonal strength to zero to compare against a run with fixed targets.
  Reset clears the run and restores the defaults.

World Map uses UESP terrain and in-game screenshots of the nine hold capitals.
See the [image credits and reuse notes](docs/artwork.md). The map spreads out
nearby businesses and factions for readability. Positions have no effect on the simulation.

The Metro diagram takes inspiration from the 2015 *Skyrim Metro System Map* by
Atelier Cartographica. Each of the seven [trade routes](src/data/corridors.ts)
has its own prosperity and trades with every listed stop. Windhelm, for example,
connects the Northern, Plains and Eastern routes. Both maps show these relationships
with the existing solid lines. The Routes tab still averages the scores of the stops.
Labyrinthian is a landmark only.
Businesses and factions without a stop use a nearby station for route information.
They have their own selectable markers and scores in both styles.

## Develop and port the model

| Guide | What it covers |
|---|---|
| [Development](docs/development.md) | Code layout, headless use, changing nodes and tests |
| [Simulation design](docs/design.md) | Tick order, calendar, tiers, routes, settings and narratives |
| [Local economies](docs/local-economies.md) | UESP sources, directional rates and 365-day experiments |
| [SKSE port](docs/skse-port.md) | Reference JSON, replay checks, game bindings and save design |
| [Dependency review](docs/skyrim-dependencies.md) | Earlier research and proposals for quests, military supply and ownership |

Run `npm run export:model` to generate [the reference bundle](docs/skse-port.md#reference-bundle)
in `artifacts/skyrim-reference.json`. This command checks that restoring the exported
state and random generator reproduces all three one-year scenarios.

## Current limits

- Browser runs live in memory. Refresh starts over. The default seed is `20261228`.
- The graph has 97 simulated economies and 162 relationships. The seven route
  scores run behind the map. The world average uses the 90 mapped economies.
- The model tracks activity. It has no inventory ledger, transaction prices,
  automatic quest detection or changes to ownership. Weights and tier thresholds
  are provisional. Balance checks cover the first 365 game days.

## Licence

The code is [MIT licensed](LICENSE). The [map and screenshots](docs/artwork.md)
have separate terms.
