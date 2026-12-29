# Skyrim dependency review

Design proposal for the [first prototype](design.md) at `868589e`. The starting point is
4E 201 after Helgen, before the player resolves the Civil War or guild quests. The linked
UESP articles document locations, dialogue, quest branches and game mechanics. The economic
effects, durations and numbers below are proposals for this simulation.

**Keep one prosperity value per role. Track who controls a hold, who buys its goods and
which routes are open separately.** A smith in neutral Whiterun can take a Legion order.
A Stormcloak camp in an Imperial hold can receive supplies from Windhelm. A change of jarl
needn't cancel every private contract.

## Civil War

### Who is stationed where?

Keep `stormcloaks` as Windhelm command. Give the Legion a local command at Castle Dour in
Solitude. Let both respond to local supply. Keep any external Imperial reserve separate
from the Legion operating in Skyrim. [Legate Rikke](https://en.uesp.net/wiki/Skyrim:Legate_Rikke)
recruits locally and assigns troops to forts. The
[Imperial missive at Fort Neugrad](https://en.uesp.net/wiki/Skyrim:Imperial_Missive_(Fort_Neugrad))
reports vulnerable supply lines around Helgen and avalanches at Pale Pass.

Use one local military role per side per hold, with stable IDs. Its posting can be a
garrison, field camp or inactive. Let command cover its own capital's garrison to avoid
counting the same purchases twice. The following starting assignments come from
[Civil War](https://en.uesp.net/wiki/Skyrim:Civil_War) and
[Military Camps](https://en.uesp.net/wiki/Skyrim:Military_Camps).

| Holds | Political control | Local military demand | Opposing field camp |
|---|---|---|---|
| Haafingar, Hjaalmarch, Falkreath, Reach | Empire | Legion | Stormcloak |
| Eastmarch, Pale, Rift, Winterhold | Stormcloaks | Stormcloak | Imperial |
| Whiterun | Balgruuf, neutral | Local guard and individual orders | Stormcloak |

Whiterun is exceptional. The [Stormcloak camp](https://en.uesp.net/wiki/Skyrim:Whiterun_Stormcloak_Camp)
can operate while Balgruuf is neutral. The [Imperial camp](https://en.uesp.net/wiki/Skyrim:Whiterun_Imperial_Camp)
only appears after a Stormcloak conquest. Neither army needs a field camp in its home hold.
Keep temporary siege staging areas out of recurring demand.

### What changes on a transfer?

1. **Assign control once.** Derive postings and eligible suppliers from the new map.
   A garrison can draw on local procurement and its command. An opposing camp depends
   on its own command, captured supplies and willing traders. End the old garrison's
   public orders. In particular, remove the unconditional `stormcloaks` links to
   Hjaalmarch and Whiterun. Preserve civilian trade unless a route is actually disrupted.
2. **Apply damage only where fighting occurred.** Replace `whiterun_empire` with
   [defence under Balgruuf](https://en.uesp.net/wiki/Skyrim:Battle_for_Whiterun_(Imperial))
   or [capture under Vignar](https://en.uesp.net/wiki/Skyrim:Battle_for_Whiterun_(Stormcloaks)).
   Both cost Severio Pelagia his life. Apply a one-time city shock and temporary disruption
   at Pelagia Farm. Keep the farm as a role. Let the anchors handle recovery.
3. **Process a truce as one transaction.** [Season Unending](https://en.uesp.net/wiki/Skyrim:Season_Unending)
   can exchange multiple holds without a siege. Apply the agreed map together, pause
   offensives and retain garrisons. Exclude Whiterun, Eastmarch and Haafingar from
   negotiated transfers. Apply Karthwasten compensation only if agreed.
4. **End the campaign at the capital.** Replace `eastmarch_empire` with the
   [fall of Windhelm](https://en.uesp.net/wiki/Skyrim:Battle_for_Windhelm) and support the
   [fall of Solitude](https://en.uesp.net/wiki/Skyrim:Battle_for_Solitude) symmetrically.
   End the losing command's regular distribution, retire the victor's field camps and
   let remaining hostile camps subsist locally at reduced activity. A surviving camp
   doesn't imply a functioning province-wide army.

For example, trading the Reach for the Rift shifts Markarth's public orders to the
Stormcloaks and Riften's to the Legion. The Reach Stormcloak camp becomes a garrison
role and the Legion takes the field there. Reverse those roles in the Rift. Disable
[Ondolemar's posting](https://en.uesp.net/wiki/Skyrim:Ondolemar) and install
[Maven as jarl](https://en.uesp.net/wiki/Skyrim:Riften). Keep the Silver-Bloods' mines
and Maven's meadery under their existing owners. Recapturing Markarth later can restore
the Imperial garrison without resurrecting Ondolemar.

## Money, supplies and trade

The [engine](../cpp/simulation.cpp) uses a positive edge to narrow a gap. For a pinned
source at 62 and a recipient at 68, that *lowers* the recipient. At the initial values,
the two external edges to Solitude contribute −0.072 points together before any noise.
Increasing the pinned value moves the reversal point. It still leaves the wrong behavior
for a purchase.

| Relationship | Proposed representation | Example |
|---|---|---|
| Shared market | Retain the existing two-way positive edge | Riverwood and its trader |
| Supply dependence | Calculate the buyer's available supply from specific providers once per day | Windhelm command supplying a field camp |
| Paid order | Bounded, one-way demand for an eligible supplier | Legion swords from [Warmaiden's](https://en.uesp.net/wiki/Skyrim:Idolaf_Battle-Born) even before Whiterun commits |
| Interruption or seizure | Suspend a particular route or apply a one-time loss and gain | [Imperial interception](https://en.uesp.net/wiki/Skyrim:Compelling_Tribute_(Imperial)) sends weapons to the Rift force and coin to Solitude. [Stormcloaks](https://en.uesp.net/wiki/Skyrim:Compelling_Tribute_(Stormcloaks)) can intercept silver and weapons in the Reach. |

**First calibration.** Give each command a fixed daily purchasing allowance in prosperity
points. Split it among its postings and suppliers using shares that sum to at most one
per command. Starting a new camp must split the allowance. Use yesterday's values for
every calculation. For each contracted supplier, add this event before the normal tick.

```text
order = allowance × share × availability × (1 − supplierProsperity / 100)
```

Availability is the ordering role's prosperity divided by 100, multiplied by access to
that supplier (0 to 1). Blocked shares go unused. Keep the allowance fixed when varying
external support so the same reinforcements don't increase both supply and spending twice.

**How supply reaches a posting.** For a first experiment, use a weighted average of
delivered supplies as the military role's resting value. A closed route contributes zero
and retains its weight. Leave civilian resting values alone. The following weights are
starting hypotheses for sensitivity tests.

| Recipient | Inputs to its resting value, on the 0–100 scale |
|---|---|
| Windhelm command | Half Windhelm, half Eastmarch |
| Castle Dour command | Half Solitude, one quarter Haafingar, one quarter external reserve |
| Active field camp | Own command × route access |
| Garrison away from home | Half delivered command supply, half local hold |

Start the external reserve at the old 62 for comparison. Vary its availability separately
from the route to Fort Neugrad. The missive describes one garrison's difficulties,
which gives little basis for fixing all Imperial supply to a single road. Under this
rule a change of control stops a hold feeding its former garrison immediately, while
existing supplies fade at the military role's anchor rate. Use events for exceptional
captures. Remove redundant trade edges between the military roles and their providers.

Start with an effective maximum order of **0.05 points/day for an individual smith**.
That gave Warmaiden's about half an extra point by day 30 and one point by day 90.
Tune the total allowance to the number of intended contracts. UESP supplies no treasury
size or reliable Imperial-to-Stormcloak spending ratio.

**Thalmor.** Remove both blanket subsidies. The
[embassy](https://en.uesp.net/wiki/Skyrim:Thalmor_Embassy) and
[Northwatch Keep](https://en.uesp.net/wiki/Skyrim:Thalmor) are plausible local customers.
Start with zero general aid and add only specific purchases when suppliers are modeled.
The [Ulfric dossier](https://en.uesp.net/wiki/Skyrim:Thalmor_Dossier:_Ulfric_Stormcloak)
describes a preference for prolonged indecision and cautious intervention. It gives
no basis for a regular payment to either army.

## Civilian dependencies by hold

The [local economy review](local-economies.md) documents the implemented industry
and settlement links, rates and results. The table below records the earlier
proposals, including quest branches that are still open.

Prioritize routes with a named supplier, buyer or quest that can change the outcome.
Retain thin geographic links as estimates until there's a better route. Avoid counting
the same traffic through a direct link, a village and a caravan simultaneously.

| Hold | Evidence from UESP | Proposed change to [the graph](../src/data/skyrim.ts) |
|---|---|---|
| Haafingar | [Dragon Bridge](https://en.uesp.net/wiki/Skyrim:Dragon_Bridge) sees more lumber demand while guards mistreat local merchants. The [Company warehouse](https://en.uesp.net/wiki/Skyrim:East_Empire_Company_Warehouse) is on Solitude's docks. | Add the Dragon Bridge mill separately from Solitude Sawmill. Direct wartime demand to the mill. Keep the warehouse as the main point of contact for Company trade with Solitude. |
| Hjaalmarch | [Stonehills](https://en.uesp.net/wiki/Skyrim:Stonehills) houses Rockwallow workers. [Pactur](https://en.uesp.net/wiki/Skyrim:Pactur) describes delayed shipments to the owner in Solitude. [Morthal](https://en.uesp.net/wiki/Skyrim:Morthal) depends on its mill, inn and apothecary. | Link mine output to workers locally and to the owner in Solitude across the hold boundary. Represent a late shipment as an interruption. Add Morthal's businesses before increasing its military support. |
| Pale | [Dawnstar](https://en.uesp.net/wiki/Skyrim:Dawnstar) relies on fishing and mining. [Beitild](https://en.uesp.net/wiki/Skyrim:Kill_Beitild) runs Iron-Breaker and feuds with Quicksilver's owner. | Keep both mines distinct. Disrupt Iron-Breaker briefly on the assassination branch. A personal feud alone doesn't establish inverse market demand for the two ores. |
| Winterhold | [Dagur](https://en.uesp.net/wiki/Skyrim:Dagur) credits College visitors for most inn business, despite [local distrust](https://en.uesp.net/wiki/Skyrim:Winterhold). | Route College visitor demand to the Frozen Hearth. Reduce the strong College–city equalizer so the College can flourish alongside a poor town. |
| Eastmarch | In [Rise in the East](https://en.uesp.net/wiki/Skyrim:Rise_in_the_East), pirates stop Company shipments while Shatter-Shield shipping continues. [Goldenrock](https://en.uesp.net/wiki/Skyrim:Goldenrock_Mine) is in Darkwater Crossing. | Replace the always-on Company–Windhelm link with a route through `windhelm_docks` restored by the quest. Keep private shipping active. Add the mine as the settlement's producer. |
| Whiterun | [Idolaf](https://en.uesp.net/wiki/Skyrim:Idolaf_Battle-Born) seeks Legion swords. The [Companions](https://en.uesp.net/wiki/Skyrim:Companions) take contracts across Skyrim from Jorrvaskr. | Keep local orders independent of initial neutrality. On [Trouble in Skyrim](https://en.uesp.net/wiki/Skyrim:Trouble_in_Skyrim), pay the Companions and relieve only the identified location and threat. |
| Falkreath | [Falkreath](https://en.uesp.net/wiki/Skyrim:Falkreath) relies on lumber. [Helgen](https://en.uesp.net/wiki/Skyrim:Helgen) is ruined and later occupied by bandits. [Siddgeir](https://en.uesp.net/wiki/Skyrim:Siddgeir) takes a cut from one band. | Keep the mill central. Disable ordinary trade at Helgen, including the Rift shortcut. Treat bandit occupation and the jarl's private arrangement as separate events. |
| Reach | The Silver-Bloods own [Cidhna](https://en.uesp.net/wiki/Skyrim:Markarth). [Sanuarach's sale](https://en.uesp.net/wiki/Skyrim:Sanuarach_Mine_(quest)) is optional. Draugr stop work at [Soljund's Sinkhole](https://en.uesp.net/wiki/Skyrim:Soljund's_Sinkhole). | Route mine proceeds by owner and keep wages local. A sale redirects only the owner's share. Restore moonstone production on clearance. Keep famine as a hypothetical stress test. |
| Rift | [Goldenglow](https://en.uesp.net/wiki/Skyrim:Loud_and_Clear) supplies honey to Black-Briar. Maven uses the Guild against [Honningbrew](https://en.uesp.net/wiki/Skyrim:Dampened_Spirits) in Whiterun. | Add Goldenglow and gate its honey supply on shipments. Change who benefits from Honningbrew after the takeover. Keep its local employment and the Riften meadery separate. |

### Routes that cross political boundaries

Replace the single five-hold caravan hub with three routes. [Khajiit Traders](https://en.uesp.net/wiki/Skyrim:Khajiit_Traders)
lists Ri'saad between **Whiterun and Markarth**, Ahkari between **Riften and Dawnstar**,
and Ma'dran between **Windhelm and Solitude**. The current graph misses Solitude.
Give each route its own turnover. [Ma'dran](https://en.uesp.net/wiki/Skyrim:Ma'dran)
identifies soldiers as buyers and pays Ri'saad a share. Model that demand on his route
even while the endpoints are at war. An interrupted route should first affect its own
merchants and endpoints.

## Guilds, bandits and the Forsworn

- **Dark Brotherhood.** Retire the global noise ramp. On
  [destruction](https://en.uesp.net/wiki/Skyrim:Destroy_the_Dark_Brotherhood!),
  deactivate Falkreath sanctuary business and its contracts. Babette, Cicero and the
  Night Mother are absent from the raid. Limit the outcome to that operation. On the
  mutually exclusive [rebuilding branch](https://en.uesp.net/wiki/Skyrim:Where_You_Hang_Your_Enemy's_Head...),
  move activity to Dawnstar. Pay Delvin in Riften once per purchased upgrade and
  apply its benefits at the new sanctuary. A lost contract can spare a specific
  local employer such as Beitild. There's no evidence for ever-increasing
  volatility at every farm in Skyrim.
- **Thieves Guild.** Replace the all-bandit cap. Start with Riften, then track four
  separate influence jobs in Whiterun, Markarth, Windhelm and Solitude. Increase fence
  capacity and Ragged Flagon business per job. After three, the separate
  [caravan agreement](https://en.uesp.net/wiki/Skyrim:Thieves_Guild_Caravan_Fence_Quest)
  can unlock mobile fences. [Under New Management](https://en.uesp.net/wiki/Skyrim:Under_New_Management)
  also requires all four jobs and Darkness Returns. Defeating Mercer alone is insufficient.
  [Silver Lining](https://en.uesp.net/wiki/Skyrim:Silver_Lining) gives a concrete local
  conflict with bandits at Pinewatch.
- **Bandits.** A negative edge widens a gap. A hold at 65 paired with bandits at 24
  *gains* 0.492 points from their hold edge alone. Stronger bandits reduce that gain,
  but a successful raid should always hurt its target. Model a raid as a loss for
  the trader and a gain for the band. Model recruitment from hardship separately.
  Give `rift_cleared` a local setback and recovery instead of an indefinite cap.
- **Forsworn.** Replace automatic shared prosperity with specific opportunities and
  disruptions. In [The Forsworn Conspiracy](https://en.uesp.net/wiki/Skyrim:The_Forsworn_Conspiracy),
  Thonar describes using the imprisoned Madanach and losing control. End that channel
  on [escape or death](https://en.uesp.net/wiki/Skyrim:No_One_Escapes_Cidhna_Mine).
  An escape can strengthen Madanach's group without making all Forsworn friendly or
  all Reach mines more productive.

## Measurements and checks

Use **365 game days** as the current balancing horizon. Check early effects and recovery
within that window, including quests completed partway through a playthrough.

These paired experiments used the original 77 economies before the addition of
[trade routes](design.md#trade-routes) and local industry weights. To reproduce
them, use the Skyrim adapter at `4ef26b3` as the base world. Start both worlds with `createState`,
give each a fresh `mulberry32` using the same seed, and call `tick` daily with
`seasonScale: 0` and other settings at their defaults. The
[seasonal checks](design.md#first-year-check) use the same seeds with routes
and seasonal demand enabled.
Average over 32 consecutive seeds starting at 20261228. Keep node order and pinned
flags fixed so the same actors receive the same random draws.

| Experiment | Mean result |
|---|---|
| Original graph minus a copy with the seven Legion and Thalmor edges removed, day 365 | Falkreath Hold +2.69, Hjaalmarch +1.91, Reach +1.44, Haafingar −0.24, Solitude −0.32 |
| Current `whiterun_empire` continuously active versus off, day 365 | Whiterun Hold −6.22, Whiterun city −3.73 |
| Remove all seven external edges in both runs. Add only a daily Warmaiden's order of `0.05 × (1 − previous value / 100)` to one run | Day 365 differences of +1.08 at the shop, +0.10 in the city and +0.02 in the hold |
| Same two worlds without external edges. Apply only a −10 city event on day one to one run | Whiterun city differences of −8.74 on day 1, −0.48 on day 30 and −0.12 on day 90 |

### When does the Brotherhood quest matter?

Vary the first active tick of `dark_brotherhood_destroyed` and leave it on through day
365. Measure the mean absolute daily change per unpinned node over days 336–365.

| First active day | Mean daily change | Runs with any node at 0 or 100 by day 365 |
|---|---:|---:|
| Never | 0.48 | 0 of 32 |
| 306 | 0.59 | 0 of 32 |
| 183 | 0.88 | 1 of 32 |
| 1 (maximum exposure) | 1.32 | 14 of 32 |

Early activation can push individual nodes to the limits within a year. Even a midyear
activation raises average daily movement in the final 30 days by about 84% across the
province. Prioritize local contract effects over a province-wide noise ramp.

### Implementation order and acceptance checks

1. Resolve Skyrim control, postings and contracts in the data adapter before each tick.
   Keep the core independent of quest IDs. Test neutral Whiterun, both battle outcomes,
   a negotiated swap, recapture and both endings. Reapplying a state must never repeat
   damage, pay twice or leave two garrisons in one hold.
2. Replace external equalizers with directed orders. Test suppliers above and below 62,
   zero access, maximum prosperity and the total allowance. Adding a camp must not
   create money. Inactive postings cannot spend or trade. Preserve random draw order
   across branches for comparable replays.
3. Implement one civilian chain end to end. Start with Windhelm shipping, where the
   Company can be blocked while its competitor trades. Then add caravan routes and
   guild branches. Check that destroying the Brotherhood leaves unrelated noise
   unchanged and that a single reputation job unlocks only its own city's influence.
   Update the [smoke checks](../scripts/smoke.mjs) that currently require global effects
   when those mechanics change.
