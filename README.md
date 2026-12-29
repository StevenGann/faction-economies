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

- **Advance time** — +1 / +7 / +30 / +365 days. Balance is evaluated over the first
  in-game year. You can keep advancing after that.
- **Player activity** — pick any node, pick a delta, and apply it; one day passes. (Selling an
  enchanted sword to Belethor's General Goods is `belethors +6`.)
- **Narrative** — toggle events like *Whiterun Hold falls to the Empire*, *Famine in the Reach*,
  *Destroy the Dark Brotherhood* or *Thieves Guild restored*. Most are caps that drag a node toward
  a new resting point while they are on; some are kind-wide (a restored guild squeezes every bandit
  band), and one is a noise ramp (with the Brotherhood gone every day is a little noisier than the
  last).
- **Model** — sliders for the noise and the anchor scale, so the dynamics can be felt rather than
  argued about. The anchor is per kind: a capital is slow, a farm is not.
- **Click any node** — its value, tier, and a history chart. Hover for values.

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

MIT — see [LICENSE](LICENSE).
