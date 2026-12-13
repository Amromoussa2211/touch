/**
 * Release gate 3: prove which database we are about to touch before touching it.
 * Usage: node scripts/preflight.mjs [--write]
 *   --write  allow destructive steps (migrations, seed) when the target matches
 */
import fs from "node:fs";
if (fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
}
const url = process.env.DATABASE_URL ?? "";
const direct = process.env.DIRECT_URL ?? "";
const expected = process.env.DEMO_PROJECT_REF ?? "";
const write = process.argv.includes("--write");

const host = (u) => {
  try { return new URL(u).host; } catch { return "(unparsable)"; }
};
const ref = (u) => (u.match(/postgres\.([a-z0-9]{16,24})/) ?? u.match(/db\.([a-z0-9]{16,24})\.supabase\.co/) ?? [])[1] ?? null;

const target = ref(url) ?? ref(direct);
const local = /localhost|127\.0\.0\.1/.test(url);

console.log("database host :", host(url));
console.log("project ref   :", target ?? "(local / none)");
console.log("expected ref  :", expected || "(not set)");

if (local) {
  console.log("target        : local Postgres — safe to migrate and seed");
  process.exit(0);
}
if (!expected) {
  console.error("\nREFUSED: this is a remote database and DEMO_PROJECT_REF is not set.");
  console.error("Set DEMO_PROJECT_REF to the Touch demo project ref and run again.");
  process.exit(1);
}
if (target !== expected) {
  console.error(`\nREFUSED: connected project ${target ?? "unknown"} is not the Touch demo project ${expected}.`);
  process.exit(1);
}
if (write && process.env.DEMO_SEED_CONFIRM !== "yes") {
  console.error("\nREFUSED: set DEMO_SEED_CONFIRM=yes to run destructive steps against the demo project.");
  process.exit(1);
}
console.log("target        : Touch demo project — matches. Proceed.");
