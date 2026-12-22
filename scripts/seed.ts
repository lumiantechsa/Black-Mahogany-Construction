/**
 * Checks and exports the fictional demonstration data.
 *   npm run seed                 prints the record counts
 *   npm run seed -- out.json     also writes the data to a file for review
 * The browser builds the same data on first use and when the data is reset, so no seeding step is needed to deploy.
 */
import { writeFileSync } from "node:fs";
import { buildSeed } from "@/lib/data/seed";

const seed = buildSeed(new Date());
const minimum: Partial<Record<keyof typeof seed, number>> = { customers: 25, enquiries: 35, suppliers: 15, materials: 80, visits: 12, quotations: 20, procurement: 15 };
let short = false;
for (const [key, value] of Object.entries(seed)) {
  if (!Array.isArray(value)) continue;
  const min = minimum[key as keyof typeof seed];
  if (min && value.length < min) short = true;
  console.log(`${key.padEnd(18)}${String(value.length).padStart(5)}${min ? `   minimum ${min}` : ""}`);
}
const out = process.argv[2];
if (out) { writeFileSync(out, JSON.stringify(seed, null, 2)); console.log(`Written to ${out}`); }
if (short) { console.error("Some record counts are below the minimum."); process.exit(1); }
