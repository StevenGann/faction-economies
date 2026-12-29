# Design — Faction Economies

The model, its drivers, and the decisions made for the first cut.

Balance for the first **365 game days** of a playthrough. Check how soon a change is
visible and how quickly it fades. The simulator can keep advancing past day 365.

## The model

- **One scalar per node, 0–100.** Prosperity is throughput, not stock: a hold that hoards gold and
  never trades is poor under this model, and a hold turning thin margins fast is rich. A bandit
  node carries the same kind of number — the band's own prosperity, loot and recruits — not a
  separate "pressure" quantity.
- **Nodes are roles, not people.** A shop survives its keeper. When Belethor dies and Ysolda takes
  over, the shop keeps its value and the binding re-attaches to her. Hold, capital, village,
  business, guild, faction, bandit band, Forsworn, trade route — each is a node with its own scalar.
- **Edges are signed and weighted.** A trade link is positive; a predation link is negative.
  Boundary villages carry a second, thinner edge to the neighbouring hold.
- **Anchors by kind.** Each node's own daily activity pulls it toward a resting value — a shop
  that is a shop, a mine that is a mine. The pull is per kind: a capital is a big economy that
  takes months to move, a farm feels every bad week.

  | kind | anchor |
  |---|---|
  | hold, capital | 0.05 |
  | guild | 0.04 |
  | faction | 0.03 |
  | village, route | 0.02 |
  | business | 0.01 |
  | bandit | 0.06 |
  | forsworn | 0.05 |

  Bandits are held harder than anything else because their link is self-reinforcing and the anchor
  is the only thing keeping the pair off the rails (see Edge semantics).
- **Sources, not participants.** The Empire and Dominion nodes are **pinned**: held at a constant
  value, no noise, no anchor, and an edge moves the hold but not them. They are the one place in
  Skyrim's economy where the money comes from outside.

## The four drivers

1. **Player economic activity** — buying, selling, investing. In the prototype: pick a node, pick a
   delta, apply one day.
2. **Player narrative** — quests and non-trading actions, authored case by case. Two forms:
   - **pressure**: while active, a node above a cap is pulled down toward it (or a node below a
     floor is lifted). A pressure can name one node or a whole kind — "the Thieves Guild is back"
     caps every bandit node at 22.
   - **noise ramp**: a narrative can add Brownian motion per tick it has been active. Destroying
     the Dark Brotherhood adds 0.005 to every node's daily noise for each day since, counted in
     `state.narrativeDays` so the ramp is deterministic and replayable.
3. **Randomness** — a small per-node random term every tick: a random walk that keeps the model
   fuzzy and lets it trend.
4. **Seasonal demand** shifts the resting target for each economy. Its existing
   anchor determines how quickly the score responds.

## Calendar and seasonal demand

Day zero uses the usual new-game date from the [UESP Skyrim calendar](https://en.uesp.net/wiki/Skyrim:Calendar),
Sundas, 17 Last Seed, 4E 201. The [Tamrielic calendar](https://en.uesp.net/wiki/Lore:Calendar)
places Last Seed in autumn. The 365-day year has 28 days in Sun's Dawn.
Weekdays continue across New Year, so day 365 is Morndas, 17 Last Seed, 4E 202.

These are tuning choices for the [Skyrim adapter](../src/data/calendar.ts).
The amounts are changes in **target points** at 1× seasonal strength.

| Season | Starts | Farms | Alchemy | Other unpinned economies |
|---|---|---:|---:|---:|
| Spring | 1 Sun's Dawn | +18 | −6 | +2 |
| Summer | 1 Second Seed | −18 | −6 | +3 |
| Autumn | 1 Last Seed | +18 | −6 | −2 |
| Winter | 1 Sun's Dusk | −18 | +18 | −3 |

All ten farms use the harvest cycle. [Angeline's Aromatics](https://en.uesp.net/wiki/Skyrim:Angeline%27s_Aromatics)
is the current graph's alchemy shop. Businesses have a slow 0.01 anchor, so their
targets need a larger swing to produce a visible change within a single season.
For example, Pelagia Farm starts at 42 with an autumn target of 60. Its first
day's seasonal pull adds 0.18 points before considering noise and trade.

Day zero preserves the authored starting scores. A tick uses the destination
date's target, clamped to 0–100. The calendar runs off the simulation day and
consumes no random draws. Set `seasonScale` to zero for the original baseline.
The next-season button runs every intervening tick, including active events.

### First-year check

Using the 32 seeds from the [dependency review](skyrim-dependencies.md#measurements-and-checks),
run days 1–365 at default settings without events. Average each group's scores
over the days in each season, including both portions of autumn.

| Group | Spring | Summer | Autumn | Winter |
|---|---:|---:|---:|---:|
| Farms | 48.80 | 46.31 | 48.11 | 44.49 |
| Alchemy | 56.55 | 53.13 | 51.33 | 57.73 |
| Other unpinned economies, including routes | 43.63 | 45.76 | 42.20 | 40.94 |

## The tick

Once per game day, in this order:

0. Advance the narrative clock; compute this tick's noise (base + ramp).
1. Apply events that landed during the day.
2. Apply active narrative pressures (caps and floors, single-node or by kind).
3. Add noise and pull each node toward its seasonally adjusted resting target by its kind's anchor.
4. The edge pass: move every node by its relative difference with each neighbour, times the
   relationship strength.
5. Clamp to 0..100.

Pinned nodes skip 1–4 entirely: no events, no pressure, no noise, no anchor, no edge movement.

## Edge semantics

A **trade edge (+1)** is an equalizer: the gap between the two values closes.

A **predation edge (−1)** is the same rule with the sign flipped: the gap widens. The richer end
of a predation link gains and the poorer end loses — a poor hold pushes its bandits up, a strong
band gives its hold another reason to stay poor. The rule is the authored one: *relative
difference times relationship strength*.

That makes the pair positively self-reinforcing, so the anchor is load-bearing. Stability needs a
node's anchor to exceed twice its total predation strength; the bandit anchor (0.06) sits well
above their 0.0165, which is why this is stable. Below that, the pair runs to the rails. An earlier
build tried a zero-sum rule to stop that; it was replaced once the anchor existed and the sign flip
turned out to hold. The invariant to keep in mind when retuning: **anchor > 2 × the node's sum of
negative edge strengths.**

Both directions of the sign stay: a richer Reach raises the Forsworn node (positive link), richer
holds lower their bandit node (negative link).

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

The boundaries are provisional estimates from the prototype's distribution.

## The data (Skyrim)

The [Skyrim graph](../src/data/skyrim.ts) has 84 nodes and 151 edges.

- 9 holds, 9 capitals, 11 villages (boundary ones linked to two holds)
- 29 businesses — farms, mines, mills, shops, meaderies, the East Empire warehouse
- guilds and factions: Companions, College of Winterhold, Thieves Guild, Dark Brotherhood,
  East Empire Company, Khajiit caravans, Stormcloak Army, Imperial Legion, Thalmor
- one bandit node per hold (negative links), one Forsworn node (positive links to the Reach)
- 7 trade routes with 34 positive links to 21 distinct stops

The funding asymmetry is in the graph: the Stormcloaks take edges from Eastmarch and Windhelm and
thin links from their holds. The Imperial Legion and the Thalmor are **pinned sources** at 62,
spending into the holds they garrison — Haafingar (the Legion's high command, the Thalmor embassy),
Hjaalmarch, Falkreath, the Reach.

Authored edge weights are relative (0.1 strong, 0.03 thin); `COUPLING = 0.15` converts each weight
into the fraction of the gap moved per day, so a node with half a dozen links still moves at a pace
the eye can follow. With `noise = 1` and the anchors above, the standard deviation across
nodes averaged 10.9 points on day 365 for the 32 seeds above, both with seasonal demand
and with `seasonScale = 0`.

### Trade routes

Each [numbered line](../src/data/corridors.ts) starts at the mean prosperity of its
stops. That mean sets its base resting target. The route then follows the general
seasonal cycle and trades with each stop at the village–hold weight of 0.08
(1.2% of the gap per day). Stop order only determines the path drawn on the map.
A windfall at Pelagia Farm can reach Central on the first tick and Helgen on the
second. Helgen can then carry the effect to Southern.

The maps use the same solid lines for these routes. The Routes tab reports the
current mean of the stops, which can differ from the route's own score. The ledger
and world average cover the 77 mapped economies. Assigning a nearby station to a
shop or faction for navigation adds no trade links.

## Narrative events modelled so far

| Narrative | Effect |
|---|---|
| Civil War — Whiterun Hold falls to the Empire | caps Whiterun hold and city |
| Civil War — Eastmarch falls to the Empire | caps Eastmarch and the Stormcloaks |
| Famine in the Reach | caps the Reach and Markarth |
| Bandit camps cleared in the Rift | caps the Rift bandits |
| Destroy the Dark Brotherhood | +0.005 noise to every node per day since, compounding |
| Thieves Guild restored (Mercer defeated) | caps every bandit at 22 (rate 0.03); lifts the guild toward 65 |

## Open questions

[Skyrim dependency review](skyrim-dependencies.md) recommends answers to these questions,
with UESP sources, simulation results and proposed checks. The questions below describe
the running prototype.

- How strong should the outside money be? The pinned value (62) and the edge weights into the
  Imperial holds are guesses — they set both the level Haafingar sits at and how much the Empire
  lifts a hold it garrisons.
- Should destroying the Dark Brotherhood affect every node, or only locations and
  businesses tied to its contracts? Compare early and late completions by day 365.
- The war relationship strength: a hold under occupation should stop feeding its own Stormcloak
  camp (per-hold camp nodes, next pass), not suppress the faction node in every hold.
- Whether a single "Stormcloak Army" node is coarse enough to keep: camps per hold are the agreed
  next shape.
