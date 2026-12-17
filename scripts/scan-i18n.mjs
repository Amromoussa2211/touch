/**
 * What is still Arabic-only.
 *
 * The app translates at render: `<T ar="…"/>` looks the Arabic string up in
 * src/lib/dictionary.ts and returns English when the reader is on English. So the real
 * gap is not "Arabic in the source" — it is "Arabic with no English entry", because that
 * string will show as Arabic on an English screen no matter how it is wrapped.
 *
 * This reads the source, collects every Arabic string literal and JSX text node outside
 * comments, and checks it against the dictionary:
 *
 *   node scripts/scan-i18n.mjs              per-file counts of strings with no entry
 *   node scripts/scan-i18n.mjs --total      the number alone
 *   node scripts/scan-i18n.mjs --file app/page.tsx   the missing strings in one file
 *
 * Data (salon names, service names, city names) lives in the database, not in the source,
 * so it is not counted here at all.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const AR = /[\u0600-\u06FF]/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(name) && !name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

/** the keys of the dictionary, read as text so this runs without a build */
function dictionaryKeys() {
  const keys = new Set();
  for (const f of ["src/lib/dictionary.ts", "src/lib/dictionary-country.ts"]) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/^\s*"((?:[^"\\]|\\.)*)"\s*:/gm)) keys.add(m[1].replace(/\\"/g, '"'));
    for (const m of src.matchAll(/^\s*'((?:[^'\\]|\\.)*)'\s*:/gm)) keys.add(m[1]);
  }
  return keys;
}

/** a file that carries its own English next to each Arabic value needs no dictionary entry */
function hasInlineEnglish(src) {
  const keys = new Set([...src.matchAll(/(\w+)\s*:\s*["'`]/g)].map((m) => m[1]));
  const enKeys = [...keys].filter((k) => /En$/.test(k)).map((k) => k.slice(0, -2));
  return { keys, enKeys: new Set(enKeys) };
}

function arabicStrings(src) {
  const body = src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  const out = new Set();
  for (const m of body.matchAll(/(["'`])((?:[^"'`\\]|\\.)*?)\1/g)) {
    if (AR.test(m[2])) out.add(m[2].replace(/\\"/g, '"').replace(/\\'/g, "'"));
  }
  for (const m of body.matchAll(/>([^<>{}]*[\u0600-\u06FF][^<>{}]*)</g)) {
    const t = m[1].trim();
    if (t) out.add(t);
  }
  return out;
}

const dict = dictionaryKeys();
const rows = [];
let total = 0;

for (const file of walk("src")) {
  if (/lib\/dictionary/.test(file)) continue;
  const src = readFileSync(file, "utf8");
  if (!AR.test(src)) continue;
  const { enKeys } = hasInlineEnglish(src);
  const missing = [...arabicStrings(src)].filter((s) => {
    if (dict.has(s) || dict.has(s.trim())) return false;
    // a value whose sibling `<key>En` exists in the same file is already bilingual
    const re = new RegExp(`(\\w+)\\s*:\\s*[\"'\`]${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\"'\`]`);
    const hit = src.match(re);
    if (hit && enKeys.has(hit[1])) return false;
    return true;
  });
  if (missing.length) {
    rows.push({ file: file.replace(/^src\//, ""), missing });
    total += missing.length;
  }
}
rows.sort((a, b) => b.missing.length - a.missing.length);

const only = process.argv.indexOf("--file");
if (process.argv.includes("--total")) console.log(total);
else if (only > -1) {
  const f = process.argv[only + 1].replace(/^src\//, "");
  const row = rows.find((r) => r.file === f);
  if (!row) console.log("nothing missing in", f);
  else for (const s of row.missing) console.log("-", s);
} else {
  for (const r of rows) console.log(String(r.missing.length).padStart(4), r.file);
  console.log(String(total).padStart(4), "TOTAL strings with no English entry");
}
