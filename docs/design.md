# Design — Faction Economies

The model, its drivers, and the decisions made for the first cut.

## The model

- **One scalar per node, 0–100.** Prosperity is throughput, not stock: a hold that hoards gold and
  never trades is poor under this model, and a hold turning thin margins fast is rich.
- **Nodes are roles, not people.** A shop survives its keeper. When Belethor dies and Ysolda takes
  over, the shop keeps its value and the binding re-attaches to her. Hold, capital, village,
  business, guild, faction, bandit band, Forsworn — each is a node with its own scalar.
- **Edges are signed and weighted.** A trade link is positive; a predation link is negative.
  Boundary villages carry a second, thinner edge to the neighbouring hold.
- **Nodes carry a resting point.** Each node's own daily activity (its jobs, its trade) pulls it
  toward a resting value — a shop that is a shop, a mine that is a mine. Without this anchor the
  edge pass would flatten the whole map to a single number within a couple of weeks.

## The three drivers

1. **Player economic activity** — buying, selling, investing. In the prototype: pick a node, pick a
   delta, apply one day.
2. **Player narrative** — quests and non-trading actions, authored case by case as pressures. In
   the prototype these are *caps*: while active, a node above the cap is pulled down toward it.
   (For example: a hold handed to the Empire by the Civil War or Season Unending has its
   Stormcloak-sympathising spirit capped below its old resting point.)
3. **Randomness** — a small per-node random term every tick: a random walk that keeps the model
   fuzzy and lets it trend.

## The tick

Once per game day, in this order:

1. Apply events that landed during the day.
2. Apply active narrative pressures (caps and floors).
3. Add noise and pull each node toward its resting value.
4. The edge pass: move every node by its relative difference with each neighbour, times the
   relationship strength.
5. Clamp to 0..100.

## Edge semantics

A **trade edge (+1)** is an equalizer: the gap between the two values closes.

A **predation edge (−1)** cannot be a sign-flipped equalizer. Flipping the sign gives the pair
positive feedback (a rich hold drives its bandits ever lower, a poor one drives them ever higher),
and the pair runs to the rails in a few weeks. The first build did exactly that and every bandit
node sat at 0 with every hold at 100.

The prototype instead makes a predation edge **zero-sum**: the two values are pushed to sum to
100. One side's gain is the other's loss, the gap widens as a consequence, and the pair has a
stable resting point instead of an explosive one. That is the one place the engine's arithmetic
departs from "relative difference times strength" as first written, and it is the thing most
worth arguing with.

Both directions of the sign have been kept: a richer Reach raises the Forsworn node (positive
link), richer holds lower their bandit node and vice versa (negative link).

## Tiers

The scalar maps to five tiers, which are what a game build would read out as world state
(outfits, stock, spawn counts):

| Tier | Range |
|---|---|
| destitute | 0–24 |
| struggling | 25–39 |
| steady | 40–49 |
| prospering | 50–64 |
| thriving | 65–100 |

The boundaries were placed on the prototype's 365-day distribution, not derived from gameplay.

## The data (Skyrim)

`src/data/skyrim.ts` is a 77-node, 110-edge first pass:

- 9 holds, 9 capitals, 11 villages (boundary ones linked to two holds)
- 29 businesses — farms, mines, mills, shops, meaderies, the East Empire warehouse
- guilds and factions: Companions, College of Winterhold, Thieves Guild, Dark Brotherhood,
  East Empire Company, Khajiit caravans, Stormcloak Army, Imperial Legion, Thalmor
- one bandit node per hold (negative links), one Forsworn node (positive links to the Reach)

The funding asymmetry is in the graph: the Stormcloaks take edges from Eastmarch and Windhelm and
thin links from the holds; the Imperial Legion and the Thalmor carry **no edges at all**, because
they are funded from outside Skyrim.

Authored edge weights are relative (0.1 strong, 0.03 thin); `COUPLING = 0.15` converts each weight
into the fraction of the gap moved per day, so a node with half a dozen links still moves at a pace
the eye can follow. `noise = 1` and `relax = 0.1` were chosen from a quick sweep so the map keeps a
spread around its authored values (tier-coloured, 13–63 after a year) instead of collapsing.

## Open questions

- Is prosperity the right scalar for a bandit node, or should its scalar be something like
  *pressure* and only read inversely against the hold?
- Should the anchor's strength vary by kind (a capital holds its shape, a hamlet is easily swayed)?
- What is the right relationship strength for war: does a hold under occupation suppress the
  Stormcloak node in every hold, or only its own?
- Does the same edge pass want a decay term as the gap widens (rather than the zero-sum rule)?
