# Faction Economies

A prosperity model for Skyrim's economic actors, and a web prototype that runs it.

**Live:** https://stevengann.com/faction-economies/

This is the **prototype** for a Skyrim mod idea: every hold, capital, village, farm, mine, shop,
guild, bandit band and army gets one **prosperity scalar** (0–100); signed **edges** link them;
three drivers move the numbers — the player trading, the player's story choices, and plain
randomness — and once per day every node is updated by its relative difference with each neighbour.
The same scalar then drives everything the game shows: outfits, merchant stock and gold, prices,
and how many people (or bandits, or soldiers) live in a place.

It is deliberately engine-agnostic. Nothing in `src/core/` mentions Skyrim; `src/data/skyrim.ts`
is the adapter that supplies one world. The same engine is meant to be pointed at Fallout,
Minecraft or Mount & Blade.

## Running it

```
npm install
npm run dev        # local dev server
npm run build      # type-check + build to dist/
npm run smoke      # headless model checks, no browser needed
```

## What you can do on the page

- **World Map** shows capitals and villages. Drag to pan, pinch or scroll to zoom, or
  enable Local detail in Layers. At province scale, capitals represent their holds'
  trade routes. Local detail shows all 77 nodes and their actual connections.
- **Metro** switches to a schematic of seven travel corridors serving 21 stops. Switch
  views without interrupting the run or changing your selection. Select a line to see
  its stops in order and their mean prosperity. Toggle **Prosperity** to see live scores.
  On small screens, tap the highlighted line's name to open the stop list.
- **Search** with `/` or select a marker to see prosperity, follow connections and
  chart up to a year of history. The **Ledger** filters by kind and sorts by name,
  prosperity or change over the last seven days.
- **Advance time** in steps of 1, 7, 30 or 365 days, or play one day per second.
  Opening a dialog pauses playback. Balance is evaluated over the first in-game year.
- **Player activity** changes a selected economy and advances one day. Try adding six
  points to Belethor's General Goods. The Legion and Thalmor are fixed sources.
- **Events** toggle ongoing effects such as famine in the Reach or restoration of the
  Thieves Guild. Check the activity log for event toggles and player actions.
- **Model settings** control daily noise and the strength of the pull toward each
  economy's resting value. Reset clears the run and restores the defaults.

World Map uses UESP terrain and in-game screenshots of the nine hold capitals.
See the [image credits and reuse notes](docs/artwork.md). The map spreads out
nearby businesses and factions for readability. Positions have no effect on the simulation.

The Metro diagram takes inspiration from the 2015 *Skyrim Metro System Map* by
Atelier Cartographica. Its [corridors](src/data/corridors.ts) show possible paths
between markets. Direct economic links and their weights still come from
[the simulation graph](src/data/skyrim.ts). Labyrinthian is a landmark only.
Businesses and factions without their own stop use a nearby station for navigation
and retain their own prosperity scores.

## First-pass caveats

- The Skyrim node graph (holds, capitals, villages, businesses, guilds, factions, bandits, Forsworn)
  is a **hand-authored first pass**: the names are real places, the links and numbers are a sketch,
  not a survey of the game. Treat `src/data/skyrim.ts` as data to correct.
- There is no persistence — refresh resets the run. The seed is fixed (`20261228`) so the same
  inputs give the same numbers.
- Spread, node counts and thresholds are tuned for the prototype, not balanced for play.

## Design

See [docs/design.md](docs/design.md) for the model, the drivers, and the decisions taken while
building the first cut.

## Licence

The code is [MIT licensed](LICENSE). The [map and screenshots](docs/artwork.md)
have separate terms.
