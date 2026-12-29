# Design — Faction Economies

The [web demo](https://stevengann.com/faction-economies/) and
[Faction Economies Core](../skse/README.md) share the same model. The demo
lets you inject player activity and narrative events. Core currently runs
the baseline simulation against Skyrim's calendar.

Balance for the first **365 game days** of a playthrough. Check how soon a change is
visible and how quickly it fades. The simulator can keep advancing past day 365.

## The model

- **Prosperity measures activity.** Each node has a score from 0 to 100.
  A hold can hoard gold while trade stagnates. A bandit band's score
  represents its own success in recruiting and obtaining loot.
- **IDs follow roles.** A shop keeps its score when a new keeper takes over.
  The same principle applies to guilds, armies and trade routes.
- **Relationships carry signed rates.** Trade is positive and predation
  negative. A business and its settlement can influence one another at
  different rates. A border village can also trade with a neighboring hold.
- **Anchors pull scores toward a target.** Each day, a higher anchor rate
  corrects a larger fraction of the gap between a score and its target.
  Local shocks tend to last longer at a farm than at a capital.
- **External sources stay fixed.** The Imperial Legion and the Thalmor
  represent outside funding. A link can influence the recipient while the
  source keeps its starting score.

| Kind | Daily anchor rate |
|---|---:|
| Hold, capital, Forsworn | 0.05 |
| Guild | 0.04 |
| Faction | 0.03 |
| Village, route | 0.02 |
| Business | 0.01 |
| Bandit | 0.06 |

## The four drivers

1. **Player economic activity.** The prototype applies a one-time point
   change to a selected economy and advances one day.
2. **Narratives.** Active story effects can push individual scores or all
   members of a kind toward a cap or floor. They can also increase daily
   noise. Each narrative's counter advances only on active days.
3. **Random variation.** Each unpinned node draws a uniform random step
   from the day's noise range. The seeded generator makes runs reproducible.
4. **Seasonal demand.** A repeating adjustment shifts each economy's resting
   target. Its anchor determines how quickly the score responds.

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

All eleven farms, including Goldenglow's apiary, use the harvest cycle.
[Angeline's Aromatics](https://en.uesp.net/wiki/Skyrim:Angeline%27s_Aromatics)
and the [Thaumaturgist's Hut](https://en.uesp.net/wiki/Skyrim:Thaumaturgist%27s_Hut)
use the alchemy cycle. Businesses have a slow 0.01 anchor, so their
targets need a larger swing to produce a visible change within a single season.
For example, Pelagia Farm starts at 42 with an autumn target of 60. Its first
day's seasonal pull adds 0.18 points before considering noise and trade.

Day zero preserves the authored starting scores. A tick uses the destination
date's target, clamped to 0–100. The calendar runs off the simulation day and
consumes no random draws. Set `seasonScale` to zero to disable seasonal changes.
The next-season button runs every intervening tick, including active events.

### First-year check

Using the 32 seeds from the [dependency review](skyrim-dependencies.md#measurements-and-checks),
run days 1–365 at default settings without events. Average each group's scores
over the days in each season, including both portions of autumn.

| Group | Spring | Summer | Autumn | Winter |
|---|---:|---:|---:|---:|
| Farms | 48.76 | 46.28 | 48.47 | 44.87 |
| Alchemy | 46.49 | 43.36 | 41.61 | 47.70 |
| Other unpinned economies, including routes | 43.21 | 45.28 | 42.17 | 40.88 |

## The tick

Each tick advances one game day. The [engine](../cpp/simulation.cpp) applies
these steps in order.

1. Calculate extra noise from previously active days and advance narrative counters.
2. Apply one-time player events.
3. Apply active caps and floors in order.
4. Add noise and pull each score toward the destination day's seasonal target.
5. Compute trade and predation from a shared snapshot, then apply their combined effects.
6. Clamp each score to 0–100.

Pinned sources skip all score changes and consume no random draws. See the
[daily tick contract](skse-port.md#daily-tick-contract) for replay details.

## Edge semantics

For a **trade link** from A to B, B moves by `strength × (A − B)` while A
moves by `reverseStrength × (B − A)`. When the reverse rate is absent both
directions use `strength`. This lets a small town depend heavily on a mine
without forcing the mine to recover quickly whenever the town does well.
The two changes need not sum to zero. The [local economy review](local-economies.md)
explains the evidence and tests by hold.

**Predation** flips the sign of both changes. The richer end gains and the
poorer end loses. For the same bandit score, increasing local prosperity
decreases the band's daily change. The Forsworn have positive links to the
Reach instead, so they benefit from greater local prosperity.

Negative links can amplify differences. As a tuning check, keep the anchor
above twice the sum of incoming predation rates and rerun the full-year
tests. Each bandit band's default anchor is 0.06 and its combined predation
rate is 0.0165. The check is a heuristic. Noise, settings and the rest of
the graph also affect whether a score reaches a limit.

## Tiers

The simulation assigns tiers before rounding for display. For example, 24.01
is struggling even if it appears as 24.0. Core reports this classification.
[Faction Economies Merchants](../skse/README.md#merchant-restocks) uses
the numeric score directly. For prosperity `p` floored at 1, generated gold
scales by `10^((p - 50) / 49)` below 50 and `10^((p - 50) / 50)` at or
above 50. Each half of the range spans a tenfold change. At a restock,
24.01 gives an effective level of 24 and about 0.295× the generated gold.

| Tier | Score |
|---|---|
| destitute | 0 through 24 |
| struggling | above 24 through 39 |
| steady | above 39 through 49 |
| prospering | above 49 through 64 |
| thriving | above 64 through 100 |

## The data (Skyrim)

The [Skyrim graph](../src/data/skyrim.ts) has 97 nodes and 162 edges.

- 9 holds, 9 capitals, 11 villages (boundary ones linked to two holds)
- 42 businesses including farms, mines, mills, shops, docks, fisheries and meaderies
- guilds and factions: Companions, College of Winterhold, Thieves Guild, Dark Brotherhood,
  East Empire Company, Khajiit caravans, Stormcloak Army, Imperial Legion, Thalmor
- one bandit node per hold (negative links), one Forsworn node (positive links to the Reach)
- 7 trade routes with 34 positive links to 21 distinct stops

The funding asymmetry is in the graph: the Stormcloaks take edges from Eastmarch and Windhelm and
thin links from their holds. The Imperial Legion and the Thalmor are **pinned sources** at 62,
spending into the holds they garrison — Haafingar (the Legion's high command, the Thalmor embassy),
Hjaalmarch, Falkreath, the Reach.

Typical weights include 0.03 for a thin link and 0.30 for a major industry.
`COUPLING = 0.15` converts each weight
into the fraction of the gap moved per day, so a node with half a dozen links still moves at a pace
the eye can follow. With `noise = 1` and the anchors above, the standard deviation across
nodes averaged 10.7 points on day 365 for the 32 seeds above, both with seasonal demand
and with `seasonScale = 0`.

### Trade routes

Each [numbered line](../src/data/corridors.ts) starts at the mean prosperity of its
stops. That mean sets its base resting target. The route then follows the general
seasonal cycle and trades with each stop at a weight of 0.08
(1.2% of the gap per day). Stop order only determines the path drawn on the map.
A windfall at Pelagia Farm can reach Central on the first tick and Helgen on the
second. Helgen can then carry the effect to Southern.

The maps use the same solid lines for these routes. The Routes tab reports the
current mean of the stops, which can differ from the route's own score. The ledger
and world average cover the 90 mapped economies. Assigning a nearby station to a
shop or faction for navigation adds no trade links.

## Narrative events modelled so far

| Narrative | Effect |
|---|---|
| Civil War — Whiterun Hold falls to the Empire | caps Whiterun hold and city |
| Civil War — Eastmarch falls to the Empire | caps Eastmarch and the Stormcloaks |
| Famine in the Reach | caps the Reach and Markarth |
| Bandit camps cleared in the Rift | caps the Rift bandits |
| Destroy the Dark Brotherhood | adds 0.005 to the daily noise amplitude for each previously active day |
| Thieves Guild restored (Mercer defeated) | pulls bandits above 22 down at 0.03 and lifts the guild toward 65 at 0.02 |

## Open questions

[Skyrim dependency review](skyrim-dependencies.md) recommends answers to these questions,
with UESP sources, simulation results and proposed checks. The questions below describe
the running prototype.

- How strong should the outside money be? The pinned value (62) and the edge weights into the
  Imperial holds are guesses — they set both the level Haafingar sits at and how much the Empire
  lifts a hold it garrisons.
- Should destroying the Dark Brotherhood affect every node, or only locations and
  businesses tied to its contracts? Compare early and late completions by day 365.
- How should a change of control affect a local garrison and its field camp?
  The current graph combines all Stormcloak activity into one node.
