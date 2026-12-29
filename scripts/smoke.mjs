import { tick, createState, tierOf, TIERS, clamp, restingTarget } from "../src/core/engine.ts";
import { calendarDate, dateLabel, nextSeason, yearLength, harvest, alchemy, general } from "../src/data/calendar.ts";
import { mulberry32 } from "../src/core/rng.ts";
import { DEFAULT_SEED, skyrim, mapGraph, narratives } from "../src/data/skyrim.ts";
import { corridors, stations, stationAssignments } from "../src/data/corridors.ts";
import { wide, narrow } from "../src/data/metro-layout.ts";

let failed = 0;
function check(name, cond, detail = "") {
  if (cond) {
    console.log(`ok   ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

// --- the data is a coherent graph -------------------------------------------
const ids = new Set(skyrim.nodes.map((n) => n.id));
check("node ids are unique", ids.size === skyrim.nodes.length);
const mappedIds = new Set(mapGraph.nodes.map((n) => n.id));
const routes = skyrim.nodes.filter((n) => n.kind === "route");
const initial = createState(skyrim);
check("each corridor has one distinct trade node", routes.length === corridors.length &&
  new Set(corridors.map((c) => c.id)).size === corridors.length &&
  corridors.every((c) => routes.some((n) => n.id === c.id && !n.pinned)));
check("routes trade once with each listed stop and nobody else", corridors.every(({ id, stops }) => {
  const links = skyrim.edges.filter((e) => e.a === id || e.b === id);
  return links.length === stops.length && stops.every((stop) => links.some((e) =>
    e.sign === 1 && (e.a === id ? e.b : e.a) === stop));
}));
check("route prosperity starts at the mean of its stops", corridors.every(({ id, stops }) =>
  initial.values[id] === stops.reduce((sum, stop) => sum + initial.values[stop], 0) / stops.length));
check("only routes and their links are omitted from the marker and dashed layers",
  skyrim.nodes.every((n) => mappedIds.has(n.id) === (n.kind !== "route")) &&
  skyrim.edges.every((e) => mapGraph.edges.includes(e) === (mappedIds.has(e.a) && mappedIds.has(e.b))));
check("metro stops are mapped economies", stations.every((id) => mappedIds.has(id)));
for (const [name, layout] of Object.entries({ wide, narrow })) {
  const points = mapGraph.nodes.map(({ id }) => layout.markers[id]);
  check(`${name} Metro places every mapped economy on the diagram`, points.every((p) =>
    p && p[0] > 0 && p[0] < layout.width &&
    (layout === wide ? p[1] > 34 && p[1] < 590 : p[1] > 0 && p[1] < 600)));
  check(`${name} Metro gives every mapped economy its own marker`,
    new Set(points.map((p) => p?.slice(0, 2).join(","))).size === mappedIds.size);
  check(`${name} Metro has a badge for every corridor`, layout.badges.length === corridors.length);
}
check("each corridor has distinct stops", corridors.every(({ stops }) =>
  stops.length > 1 && new Set(stops).size === stops.length));
const assignments = stationAssignments(mapGraph);
check("each mapped economy has a metro stop", mapGraph.nodes.every(({ id }) => stations.includes(assignments.get(id))));
check("settlements map to their own stop", skyrim.nodes
  .filter((n) => n.kind === "capital" || n.kind === "village")
  .every((n) => assignments.get(n.id) === n.id));
check("local businesses use their settlement", assignments.get("belethors") === "whiterun" &&
  assignments.get("rockwallow_mine") === "stonehills");
const reached = new Set([stations[0]]);
for (let i = 0; i < corridors.length; i++) {
  for (const { stops } of corridors) {
    if (stops.some((id) => reached.has(id))) stops.forEach((id) => reached.add(id));
  }
}
check("every metro stop is reachable", reached.size === stations.length);
const dangling = skyrim.edges.filter((e) => !ids.has(e.a) || !ids.has(e.b));
check("every edge points at a real node", dangling.length === 0, JSON.stringify(dangling.slice(0, 3)));
check(
  "no self edges",
  skyrim.edges.every((e) => e.a !== e.b),
);
check(
  "strengths are positive fractions",
  skyrim.edges.every((e) => e.strength > 0 && e.strength <= 1 &&
    (e.reverseStrength === undefined || (e.reverseStrength > 0 && e.reverseStrength <= 1))),
);
check("no relationship is counted twice",
  new Set(skyrim.edges.map((e) => [e.a, e.b].sort().join("/"))).size === skyrim.edges.length);
check(
  "signs are +1 or -1",
  skyrim.edges.every((e) => e.sign === 1 || e.sign === -1),
);
check(
  "values start in range",
  skyrim.nodes.every((n) => n.prosperity >= 0 && n.prosperity <= 100 && n.resting >= 0 && n.resting <= 100),
);
check(
  "positions are on the map",
  skyrim.nodes.every((n) => n.x >= 0 && n.x <= 1 && n.y >= 0 && n.y <= 1),
);
check(
  "narrative targets exist",
  narratives.every((na) =>
    na.effects.every((p) =>
      p.kinds
        ? p.kinds.every((k) => skyrim.nodes.some((n) => n.kind === k))
        : ids.has(p.node),
    ),
  ),
);

// --- determinism -------------------------------------------------------------
function run(world, days, seed, extras = {}) {
  const rng = mulberry32(seed);
  let state = createState(world);
  for (let i = 0; i < days; i += 1) state = tick(world, state, { rng, ...extras });
  return state;
}
const a = run(skyrim, 120, 7);
const b = run(skyrim, 120, 7);
check("same seed, same state", JSON.stringify(a.values) === JSON.stringify(b.values));
const c = run(skyrim, 120, 8);
check("different seed, different state", JSON.stringify(a.values) !== JSON.stringify(c.values));
const stream = mulberry32(DEFAULT_SEED);
check("Mulberry32 produces the reference 32-bit sequence",
  [2689133266, 1737380206, 631434864, 1699680184, 1949613911].every((word) => stream() * 2 ** 32 === word));
const firstHalf = mulberry32(7);
let split = createState(skyrim);
for (let i = 0; i < 60; i++) split = tick(skyrim, split, { rng: firstHalf });
const saved = JSON.parse(JSON.stringify({ state: split, rngState: firstHalf.getState() }));
const resumed = mulberry32(saved.rngState);
split = saved.state;
for (let i = 0; i < 60; i++) split = tick(skyrim, split, { rng: resumed });
check("restoring state and RNG at day 60 reproduces day 120", JSON.stringify(split) === JSON.stringify(a));

// --- the edge pass -----------------------------------------------------------
const rng0 = () => 0.5;

// The two stops share Central but have no other path as short as two trades.
const normal = tick(skyrim, initial, { rng: rng0 });
const bumperCrop = tick(skyrim, initial, { rng: rng0, events: [{ node: "pelagia_farm", delta: 20 }] });
check("a farm windfall reaches Central before Helgen",
  bumperCrop.values.route_central > normal.values.route_central &&
  bumperCrop.values.helgen === normal.values.helgen);
check("Central passes the windfall on to Helgen the next day",
  tick(skyrim, bumperCrop, { rng: rng0 }).values.helgen > tick(skyrim, normal, { rng: rng0 }).values.helgen);
const disruption = tick(skyrim, initial, { rng: rng0, events: [{ node: "windhelm", delta: -20 }] });
check("a disruption at Windhelm immediately affects Northern, Plains and Eastern",
  routes.every(({ id }) => ["route_northern", "route_plains", "route_eastern"].includes(id)
    ? disruption.values[id] < normal.values[id]
    : disruption.values[id] === normal.values[id]));

const pair = (sign, strength) => ({
  name: "pair",
  nodes: [
    { id: "hi", name: "hi", kind: "hold", x: 0, y: 0, prosperity: 80, resting: 80 },
    { id: "lo", name: "lo", kind: "hold", x: 1, y: 1, prosperity: 30, resting: 30 },
  ],
  edges: [{ a: "hi", b: "lo", sign, strength }],
  noise: 0,
  relax: 0,
});
const p1 = pair(1, 0.2);
let s1 = createState(p1);
s1 = tick(p1, s1, { rng: rng0 });
check("positive edge closes the gap", s1.values.hi < 80 && s1.values.lo > 30,
  JSON.stringify(s1.values));
const asymmetric = pair(1, 0.2);
asymmetric.edges[0].reverseStrength = 0.05;
const weighted = tick(asymmetric, createState(asymmetric), { rng: rng0 });
check("each direction uses its own rate on the same initial gap",
  weighted.values.hi === 77.5 && weighted.values.lo === 40);
const p2 = pair(-1, 0.2);
let s2 = createState(p2);
for (let i = 0; i < 20; i += 1) s2 = tick(p2, s2, { rng: rng0 });
check(
  "negative edge widens the gap",
  s2.values.hi > 80 && s2.values.lo < 30,
  JSON.stringify(s2.values),
);

// a pinned source keeps its value; the other end takes the whole move
const p3 = pair(1, 0.2);
p3.nodes[0].pinned = true;
let s3pin = createState(p3);
for (let i = 0; i < 20; i += 1) s3pin = tick(p3, s3pin, { rng: rng0 });
check("pinned node holds its value", Math.abs(s3pin.values.hi - 80) < 1e-9, String(s3pin.values.hi));
check("pinned node's neighbour still moves", s3pin.values.lo > 31, String(s3pin.values.lo));

// --- clamp, events, narrative pressure --------------------------------------
const one = {
  name: "one",
  nodes: [{ id: "x", name: "x", kind: "hold", x: 0, y: 0, prosperity: 96, resting: 96 }],
  edges: [],
  noise: 0,
  relax: 0,
};
let s3 = tick(one, createState(one), { rng: rng0, events: [{ node: "x", delta: 20 }] });
check("clamped at 100", s3.values.x === 100, String(s3.values.x));
const capped = tick(one, createState(one), {
  rng: rng0,
  pressures: [{ node: "x", mode: "cap", resting: 40, rate: 0.5 }],
});
check("cap pressure pulls down only when above resting", capped.values.x < 96 && capped.values.x > 40,
  String(capped.values.x));

// --- Skyrim dates and seasonal targets --------------------------------------
check("Helgen opening date", calendarDate(0).weekday === "Sundas" &&
  dateLabel(0) === "17 Last Seed, 4E 201" && calendarDate(0).season === "Autumn");
check("Skyrim month boundaries and New Year", [
  [15, "Heartfire"], [45, "Frostfall"], [76, "Sun's Dusk"], [106, "Evening Star"],
  [137, "Morning Star"], [168, "Sun's Dawn"], [196, "First Seed"], [227, "Rain's Hand"],
  [257, "Second Seed"], [288, "Midyear"], [318, "Sun's Height"], [349, "Last Seed"],
].every(([day, name]) => dateLabel(day) === `1 ${name}, 4E ${day < 137 ? 201 : 202}`));
check("365 days advance the year and weekday", yearLength === 365 &&
  dateLabel(365) === "17 Last Seed, 4E 202" && calendarDate(365).weekday === "Morndas");
check("winter spans New Year and season jumps always advance",
  nextSeason(0) === 76 && nextSeason(76) === 168 && nextSeason(137) === 168 &&
  nextSeason(168) === 257 && nextSeason(257) === 349);
const alchemists = ["angelines", "thaumaturgists_hut"];
check("eleven farms including Goldenglow and both alchemists have specialist profiles",
  skyrim.nodes.filter(n => n.seasonality === harvest).length === 11 &&
  skyrim.nodes.filter(n => n.seasonality === alchemy).length === alchemists.length &&
  skyrim.nodes.every(n => n.seasonality ===
    (n.id.endsWith("_farm") ? harvest : alchemists.includes(n.id) ? alchemy : general)));
const farm = skyrim.nodes.find(n => n.id === "pelagia_farm");
const solo = { ...one, nodes: [farm], relax: 0.1 };
const beforeWinter = { ...createState(solo), day: 75 };
const winterDay = tick(solo, beforeWinter, { rng: rng0 });
check("entering winter pulls a farm partway toward the new target",
  winterDay.values.pelagia_farm === farm.resting - 1.8 &&
  restingTarget(farm, 0) === restingTarget(farm, 365));
check("zero seasonal strength preserves the original target and movement",
  tick(solo, beforeWinter, { rng: rng0, seasonScale: 0 }).values.pelagia_farm === farm.resting);
check("seasonal targets stay bounded and pinned economies stay fixed",
  restingTarget({ ...farm, resting: 98 }, 0, 2) === 100 &&
  restingTarget({ ...farm, resting: 3 }, 76, 2) === 0 &&
  tick(skyrim, { ...createState(skyrim), day: 75 }, { rng: rng0 }).values.thalmor === 62);

// Check actual outcomes over one playthrough with trade on and noise off.
const seasonal = { Spring: [], Summer: [], Autumn: [], Winter: [] };
let year = createState(skyrim);
const undisturbed = [year.values];
for (let day = 1; day <= yearLength; day++) {
  year = tick(skyrim, year, { rng: rng0, noise: 0 });
  undisturbed.push(year.values);
  seasonal[calendarDate(day).season].push(year.values);
}
function means(profile) {
  const group = skyrim.nodes.filter(n => !n.pinned && n.seasonality === profile);
  return Object.fromEntries(Object.entries(seasonal).map(([season, values]) => {
    const total = values.reduce((sum, v) => sum + group.reduce((t, n) => t + v[n.id], 0), 0);
    return [season, total / (values.length * group.length)];
  }));
}
const farms = means(harvest), shops = means(alchemy), others = means(general);
check("farms do better in both harvest seasons",
  Math.min(farms.Spring, farms.Autumn) > Math.max(farms.Winter, farms.Summer));
check("alchemy peaks in winter", shops.Winter > Math.max(shops.Spring, shops.Summer, shops.Autumn));
check("other economies do better in the warm months",
  Math.min(others.Spring, others.Summer) > Math.max(others.Autumn, others.Winter));

// --- compare an identical one-time shock against the undisturbed year ---------
function impact(node, delta, day) {
  let state = tick(skyrim, initial, { rng: rng0, events: [{ node, delta }] });
  while (state.day < day) state = tick(skyrim, state, { rng: rng0 });
  return (id) => state.values[id] - undisturbed[day][id];
}
for (const [town, hold, primary, secondary] of [
  ["solitude", "hold_haafingar", "solitude_docks", "angelines"],
  ["morthal", "hold_hjaalmarch", "morthal_mill", "thaumaturgists_hut"],
  ["windhelm", "hold_eastmarch", "windhelm_docks", "hlaalu_farm"],
  ["whiterun", "hold_whiterun", "belethors", "warmaidens"],
  ["falkreath", "hold_falkreath", "falkreath_lumber_mill", "corpselight_farm"],
  ["markarth", "hold_reach", "cidhna_mine", "arnleif_and_sons"],
  ["riften", "hold_rift", "riften_fishery", "snow_shod_farm"],
  ["riften", "hold_rift", "blackbriar_meadery", "snow_shod_farm"],
]) {
  const major = impact(primary, -20, 30);
  const minor = impact(secondary, -20, 30);
  check(`${primary} matters more to ${town} and ${hold} than ${secondary}`,
    [town, hold].every((id) => major(id) < minor(id) && minor(id) < 0));
}
for (const [source, first, second] of [
  ["east_empire_warehouse", "solitude_docks", "solitude"],
  ["college", "frozen_hearth", "winterhold"],
  ["goldenglow_farm", "blackbriar_meadery", "riften"],
  ["pelagia_farm", "whiterun_market", "whiterun"],
  ["rockwallow_mine", "stonehills", "hold_hjaalmarch"],
  ["sanuarach_mine", "karthwasten", "hold_reach"],
]) {
  const firstDay = impact(source, 20, 1);
  check(`${source} helps ${first} before ${second}`,
    firstDay(first) > 0 && firstDay(second) === 0 && impact(source, 20, 2)(second) > 0);
}
const company = impact("east_empire", -20, 1);
check("Company losses hit its warehouse without bypassing the docks",
  company("east_empire_warehouse") < 0 && company("solitude") === 0 && company("windhelm") === 0);
check("Dawnstar benefits from both mines and fishing",
  ["iron_breaker_mine", "quicksilver_mine", "dawnstar_fishing"].every((id) => {
    const gain = impact(id, 20, 30);
    return gain("dawnstar") > 0 && gain("hold_pale") > 0;
  }));
const recovered = impact("cidhna_mine", -20, yearLength);
check("the Reach recovers from a single mining loss within a year",
  Math.abs(recovered("markarth")) < 0.1 && Math.abs(recovered("hold_reach")) < 0.1);

// --- the world at rest -------------------------------------------------------
const horizon = 365;
const baseline = run(skyrim, horizon, DEFAULT_SEED);
const vals = Object.values(baseline.values);
check(`day ${horizon} values in range`, vals.every((v) => v >= 0 && v <= 100));
const mean = vals.reduce((x, y) => x + y, 0) / vals.length;
const spread = Math.max(...vals) - Math.min(...vals);
check(`day ${horizon} keeps a spread`, spread > 10, `mean=${mean.toFixed(1)} spread=${spread.toFixed(1)}`);
check("day counter", baseline.day === horizon, String(baseline.day));

const tiers = TIERS.map((t) => t.key);
check("tier lookup covers 0..100",
  tierOf(0).key === "destitute" && tierOf(100).key === "thriving" &&
  tierOf(30).key === "struggling" && tierOf(45).key === "steady" &&
  tierOf(55).key === "prospering");
check("tiers use exact scores and inclusive upper bounds", TIERS.slice(0, -1).every((t, i) =>
  tierOf(t.max) === t && tierOf(t.max + 0.01) === TIERS[i + 1]));
check("clamp", clamp(-5) === 0 && clamp(150) === 100 && clamp(42) === 42);

// --- an event leaves a mark ---------------------------------------------------
const rngA = mulberry32(3);
let sEv = createState(skyrim);
sEv = tick(skyrim, sEv, { rng: rngA, events: [{ node: "belethors", delta: 25 }] });
const rngB = mulberry32(3);
let sNo = createState(skyrim);
sNo = tick(skyrim, sNo, { rng: rngB });
check("an event moves its node", sEv.values.belethors - sNo.values.belethors > 20,
  String(sEv.values.belethors - sNo.values.belethors));

// --- narratives: a noise ramp and a kind-wide pressure -----------------------
function churn(days, extras) {
  const rng = mulberry32(11);
  let st = createState(skyrim);
  const hist = [];
  for (let i = 0; i < days; i += 1) {
    hist.push(st.values);
    st = tick(skyrim, st, { rng, ...extras });
  }
  let tot = 0;
  let c = 0;
  for (let i = hist.length - 30; i < hist.length; i += 1) {
    for (const n of skyrim.nodes) {
      tot += Math.abs(hist[i][n.id] - hist[i - 1][n.id]);
      c += 1;
    }
  }
  return tot / c;
}
const db = narratives.find((x) => x.id === "dark_brotherhood_destroyed");
const tg = narratives.find((x) => x.id === "thieves_guild_restored");
const c0 = churn(240, {});
const cDB = churn(240, { narratives: [db] });
check("destroying the Dark Brotherhood raises the noise", cDB > c0 * 1.5,
  `base=${c0.toFixed(2)} db=${cDB.toFixed(2)}`);

function banditMean(days, extras) {
  const rng = mulberry32(11);
  let st = createState(skyrim);
  for (let i = 0; i < days; i += 1) st = tick(skyrim, st, { rng, ...extras });
  const b = skyrim.nodes.filter((n) => n.kind === "bandit").map((n) => st.values[n.id]);
  return b.reduce((x, y) => x + y, 0) / b.length;
}
const b0 = banditMean(horizon, {});
const bTG = banditMean(horizon, { narratives: [tg] });
check("a restored Thieves Guild presses bandits down", bTG < b0 - 3,
  `base=${b0.toFixed(1)} tg=${bTG.toFixed(1)}`);

let sN = createState(skyrim);
const rngN = mulberry32(5);
for (let i = 0; i < 10; i += 1) sN = tick(skyrim, sN, { rng: rngN, narratives: [db] });
check("narrative clock counts active ticks", sN.narrativeDays.dark_brotherhood_destroyed === 10,
  JSON.stringify(sN.narrativeDays));

console.log(`\n${failed === 0 ? "PASS" : "FAIL"} — ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
