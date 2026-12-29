import { writeFile } from "node:fs/promises";
import { model } from "./skyrim-model.mjs";

// Increment when save compatibility changes independently of the export format.
await writeFile(process.argv[2], JSON.stringify({ modelRevision: 1, ...model }));
