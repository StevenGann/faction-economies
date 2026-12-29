# Faction Economies

A prosperity model for Skyrim's economic actors, and a web prototype that runs it.

**Live:** https://stevengann.com/faction-economies/

This is the **prototype** for a Skyrim mod idea: every hold, capital, village, farm, mine, shop,
guild, bandit band, army and trade route gets one **prosperity scalar** (0–100). Signed **edges** link them.
Player trading, story choices, seasonal demand and daily variation move the numbers.
Once per day every node is updated by its relative difference with each neighbour.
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

- **World Map** and **Metro** show the same economies on terrain or a transit diagram.
  Switch styles while keeping the selected economy, inspector tab, zoom, layers and run.
  Drag to pan, pinch or scroll to zoom, and toggle **Prosperity** to see live scores.
- **Layers** controls place names, travel lines and economic connections independently.
  At province scale, capitals represent their holds' trade links. Zoom in or enable
  **Local detail** to see the 77 mapped economies and their 117 direct links. Dashed lines show
  trade and red dashes show predation.
- **Routes** lists the travel lines serving the selected economy. Select one of the
  seven numbered lines to see its stops in order and their mean prosperity.
  On small screens, tap the highlighted line's name to open the stop list.
- **Search** with `/` or select a marker to see prosperity, follow connections and
  chart up to a year of history. The **Ledger** filters by kind and sorts by name,
  prosperity or change over the last seven days.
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
