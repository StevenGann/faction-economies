# What each Skyrim hold depends on

In the simulation, a 20-point loss at Cidhna Mine costs Markarth **4.66 points**
after 30 days. The same loss at the general store costs the city **0.78**.
Both businesses serve Markarth, but a disruption to silver production affects
far more of the city. The [paired experiments](#first-year-experiments) below
measure that difference for all nine holds.

## Reading the rates

UESP documents trades, employers, customers and disruptions. It gives no
comparable production accounts for the nine holds. **Every rate and starting
score here is a modeling choice.** The evidence informs the ordering. The
numbers let us test whether that ordering survives trade, seasons and noise.

- A rate is the fraction of a prosperity gap applied to the recipient each day.
  It measures sensitivity. With Windhelm Docks ten points
  above Windhelm, the city gains 0.45 points and the docks lose 0.09 from
  that link. The same difference in the opposite direction reverses both moves.
- [Local links](../src/data/skyrim.ts) list the business or settlement first
  and its parent second. The rates below describe the effect **on the parent**.
  The reverse pull is usually 0.9% on businesses, 1.2% on villages and 1.5% on
  capitals. Each link uses the same snapshot, so an effect takes another day
  to cross another link.
- Most local influence runs through the settlement. A mine with a village
  payroll affects its hold through that village. The seven trade routes,
  cross-border trade and faction relationships provide additional paths.
  The Connections tab in both map styles sorts direct links by incoming rate.

## Local evidence and decisions

### The Reach

[Markarth's poor farmland and silver deposits](https://en.uesp.net/wiki/Lore:Markarth)
make mining central to the city. [The Silver-Bloods own Cidhna Mine](https://en.uesp.net/wiki/Skyrim:Markarth),
and residents of the Warrens work in mining and smelting. Cidhna carries 4.5%
into Markarth, six times [Arnleif and Sons](https://en.uesp.net/wiki/Skyrim:Lisbet)
at 0.75%. Markarth carries 3.9% into the Reach.

[Sanuarach](https://en.uesp.net/wiki/Skyrim:Karthwasten) carries 3.9% into
Karthwasten, which contributes 2.4% to the Reach. That keeps local employment
independent of the optional sale to the Silver-Bloods. The existing
[Soljund's Sinkhole](https://en.uesp.net/wiki/Skyrim:Soljund%27s_Sinkhole)
stop represents the disrupted moonstone operation at a lower 0.9% into the hold.

### Haafingar

[Solitude is a major trading port](https://en.uesp.net/wiki/Lore:Solitude).
The [Company warehouse](https://en.uesp.net/wiki/Skyrim:East_Empire_Company_Warehouse)
is one part of the docks. The Company influences its warehouse at 2.4%, the
warehouse influences the docks at 2.7%, and the port influences Solitude at
4.5%. This single path avoids crediting the city twice for the same cargo.
The warehouse feeds back to the Company at 1.5%.

Solitude carries 5.1% into Haafingar. [Dragon Bridge's lumber camp](https://en.uesp.net/wiki/Skyrim:Dragon_Bridge)
benefits from wartime demand even as other businesses struggle. It carries
3% into the village, which contributes 1.2% to the hold.

### Eastmarch

[Windhelm's Argonian dockworkers](https://en.uesp.net/wiki/Skyrim:Scouts-Many-Marshes)
and [private Shatter-Shield shipping](https://en.uesp.net/wiki/Skyrim:Orthus_Endario)
support the port. In [Rise in the East](https://en.uesp.net/wiki/Skyrim:Rise_in_the_East),
pirates have halted Company shipments while the rival still operates. The
docks carry 4.5% into Windhelm against 0.6% per farm. The Company has no
direct Windhelm link in this starting state.

Windhelm contributes 4.8% to Eastmarch. [Steamscorch](https://en.uesp.net/wiki/Skyrim:Kynesgrove)
and [Goldenrock](https://en.uesp.net/wiki/Skyrim:Darkwater_Crossing) each carry
3.6% into their mining settlements. Kynesgrove and Darkwater Crossing carry
1.05% and 0.9% into the hold respectively.

### Whiterun

[Whiterun is a trading hub in an agricultural hold](https://en.uesp.net/wiki/Lore:Whiterun).
[Belethor](https://en.uesp.net/wiki/Skyrim:Belethor) handles a broad range of goods,
so his store represents general trade at 3.3%. The Plains District Market
represents the separate stalls of merchants such as [Anoriath](https://en.uesp.net/wiki/Skyrim:Anoriath)
and [Carlotta](https://en.uesp.net/wiki/Skyrim:Carlotta_Valentia) at 2.1%.
Pelagia supplies Carlotta, so the farm contributes 1.5% to the market, with
no duplicate link to the city. Warmaiden's carries 0.9%. Giving Belethor's
the leading role reflects the assumed importance of general merchandise.

Whiterun contributes 3.9% to its hold. [Rorikstead's fields](https://en.uesp.net/wiki/Skyrim:Rorikstead)
give Cowflop Farm 3.3% locally and Rorikstead 1.8% regionally.
[Riverwood](https://en.uesp.net/wiki/Skyrim:Riverwood) depends on milling
(3%) alongside the trader (1.5%) and contributes 1.35% to the hold.

### The Rift

[Lake Honrich's fish](https://en.uesp.net/wiki/Skyrim:The_Rift) sustain Riften.
[Bolli's fishery](https://en.uesp.net/wiki/Skyrim:Riften_Fishery) and
[Black-Briar Meadery](https://en.uesp.net/wiki/Skyrim:Black-Briar_Meadery)
each carry 2.7% into the city, compared with 0.6% for Snow-Shod Farm. Riften
contributes 4.5% to the Rift. [Goldenglow](https://en.uesp.net/wiki/Skyrim:Goldenglow_Estate)
is a honey farm. Its normal supply relationship carries 2.4% into the meadery.
The interruption in [Loud and Clear](https://en.uesp.net/wiki/Skyrim:Loud_and_Clear)
is a possible future quest state.

[Redbelly Mine](https://en.uesp.net/wiki/Skyrim:Redbelly_Mine) is central to
Shor's Stone at 3.6%. [Temba's sawmill](https://en.uesp.net/wiki/Skyrim:Temba_Wide-Arm)
contributes 2.4% to [Ivarstead's mixed economy](https://en.uesp.net/wiki/Skyrim:Ivarstead).
Both villages contribute 0.9% to the Rift.

### Hjaalmarch

[Morthal](https://en.uesp.net/wiki/Skyrim:Morthal) has few businesses. Its
[mill](https://en.uesp.net/wiki/Skyrim:Jorgen) carries 3% locally and the
[Thaumaturgist's Hut](https://en.uesp.net/wiki/Skyrim:Thaumaturgist%27s_Hut)
0.9%, with the winter alchemy cycle. Rockwallow carries 3.9% into
[Stonehills](https://en.uesp.net/wiki/Skyrim:Stonehills), a camp built for its
workers. The mine's owner lives in Solitude, but the payroll stays local.
Morthal and Stonehills contribute 2.7% and 2.4% to Hjaalmarch respectively.

### The Pale

[Dawnstar](https://en.uesp.net/wiki/Skyrim:Dawnstar) depends on both fishing
and mining. Iron-Breaker and Quicksilver contribute 1.95% each. Dawnstar
Fishing represents the fishing trade collectively at 1.8%. The city carries
4.5% into the Pale. The [mine owners' feud](https://en.uesp.net/wiki/Skyrim:Kill_Beitild)
doesn't establish an inverse relationship between iron and quicksilver demand.

### Falkreath

[Falkreath's forest industry](https://en.uesp.net/wiki/Skyrim:Falkreath)
puts the mill at 4.2% and Corpselight Farm at 0.75%. The town carries 4.5%
into the hold. [Helgen's destruction](https://en.uesp.net/wiki/Skyrim:Helgen)
leaves little ordinary commerce. Its direct influence falls to 0.3% on
Falkreath Hold and 0.15% on the Rift. Helgen remains a stop on both marked routes.

### Winterhold

[Dagur](https://en.uesp.net/wiki/Skyrim:Dagur) says College visitors account
for most of his customers. The College influences the Frozen Hearth at 2.4%,
while the inn has only 0.3% influence on the College. The inn contributes
2.1% to town and [Birna's Oddments](https://en.uesp.net/wiki/Skyrim:Birna%27s_Oddments)
1.2%. This lets the College prosper while [the town](https://en.uesp.net/wiki/Skyrim:Winterhold)
struggles. The town contributes 3% to the hold.

## First-year experiments

Start two runs at default settings with identical seeds. Apply a single
−20-point event to the named business on day one of one run, then subtract
the control's prosperity on the same day. Average over 32 seeds from 20261228
through 20261259. Each row is a separate experiment. The final column checks
recovery after one shock, with no continuing shortage.

| Business hit | Settlement | Day 30 settlement | Day 30 hold | Day 365 settlement |
|---|---|---:|---:|---:|
| Cidhna Mine | Markarth | −4.66 | −1.38 | −0.03 |
| Arnleif and Sons | Markarth | −0.78 | −0.23 | −0.01 |
| Sanuarach Mine | Karthwasten | −5.90 | −1.06 | −0.06 |
| Solitude Docks | Solitude | −2.37 | −1.07 | ≈0 |
| Windhelm Docks | Windhelm | −3.91 | −1.39 | −0.03 |
| Hlaalu Farm | Windhelm | −0.52 | −0.19 | ≈0 |
| Belethor's | Whiterun | −2.72 | −0.81 | −0.02 |
| Warmaiden's | Whiterun | −0.74 | −0.22 | −0.01 |
| Riften Fishery | Riften | −2.51 | −0.90 | −0.02 |
| Black-Briar Meadery | Riften | −1.61 | −0.65 | −0.02 |
| Snow-Shod Farm | Riften | −0.56 | −0.20 | ≈0 |
| Morthal Lumber Mill | Morthal | −3.49 | −0.81 | −0.02 |
| Rockwallow Mine | Stonehills | −6.18 | −1.23 | −0.07 |
| Iron-Breaker Mine | Dawnstar | −2.22 | −0.88 | −0.02 |
| Dawnstar Fishing | Dawnstar | −2.05 | −0.81 | −0.02 |
| Falkreath Lumber Mill | Falkreath | −4.62 | −1.80 | −0.03 |
| The Frozen Hearth | Winterhold | −1.81 | −0.67 | ≈0 |

The two ports have identical direct rates. Solitude recovers faster because
the warehouse also pulls its docks toward the level of Company trade. In
Riften both industries initially cost the city 0.53 points. Goldenglow
helps the meadery recover, so the losses diverge by day 30.

The [smoke tests](../scripts/smoke.mjs) check the ordering of local effects,
the delay between links and recovery. These are comparisons inside the
prototype. It currently has no inventory, shipment quantities or automatic
quest-dependent changes to ownership and access.
