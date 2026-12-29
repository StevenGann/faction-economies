// Independent of native/Wasm agreement. These are the TypeScript checkpoints
// from 7d714f8 with narrative counters ordered by definition, as in the exporter.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const file = new URL("../artifacts/skyrim-reference.json", import.meta.url);
const { scenarios } = JSON.parse(await readFile(file, "utf8"));
const hashes = Object.fromEntries(scenarios.map(({ id, checkpoints }) => [
  id, createHash("sha256").update(JSON.stringify(checkpoints)).digest("hex"),
]));
assert.deepEqual(hashes, {
  baseline: "317450092cbef68f22892cdf8e48afcdef5c9a42f39bd6047c72b74ce0de2bd2",
  silver: "12fc8734df56696c82eee6634b1b4a413e2d9057211a176465e11e0d444c2c35",
  campaign: "6cdd0fca5ad16c972618d43acc66a5f31d5ec5f78af7bd719cdf5a044471783a",
});
console.log("All three scenario replays match the original TypeScript checkpoints");
