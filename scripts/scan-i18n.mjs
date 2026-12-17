/**
 * How much Arabic is still hard-coded on the English screens.
 *
 * Static on purpose: it reads the source, so it runs in a second and gives the same number
 * every time. A string that already goes through <T ar="…"/>, translate(locale, …) or
 * pick(locale, …) is translated and is not counted; everything else is Arabic text that
 * would still show on an English screen, including text that has an English entry in the
 * dictionary but is not wrapped.
 *
 *   node scripts/scan-i18n.mjs            per-screen counts, biggest first
 *   node scripts/scan-i18n.mjs --total    the number alone
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = "src";
const AR = /[\u0600-\u06FF]/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(name) && !name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

/** the file with every translated string blanked out, so what is left is untranslated */
function stripTranslated(src) {
  return src
    .replace(/ar=\{?["'`][^"'`]*["'`]\}?/g, '""')
    .replace(/translate\(\s*[A-Za-z_$][\w$.]*\s*,\s*(["'`])[^"'`]*\1/g, "translate(x, \"\")")
    .replace(/pick\(\s*[A-Za-z_$][\w$.]*\s*,\s*(["'`])[^"'`]*\1/g, "pick(x, \"\")");
}

/** arabic string literals and JSX text nodes left in the file */
function countArabic(src) {
  const body = stripTranslated(src);
  const strings = body.match(/(["'`])(?:(?!\1).)*?[\u0600-\u06FF](?:(?!\1).)*?\1/g) ?? [];
  const jsxText = body.match(/>[^<>{}]*[\u0600-\u06FF][^<>{}]*</g) ?? [];
  const comments = (body.match(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g) ?? []).join("\n");
  const inComments = (comments.match(/[\u0600-\u06FF]/g) ?? []).length > 0 ? 0 : 0;
  return strings.length + jsxText.length + inComments;
}

const rows = [];
let total = 0;
for (const file of walk(ROOT)) {
  const src = readFileSync(file, "utf8");
  if (!AR.test(src)) continue;
  // the dictionary is where the translations live, not a screen that needs them
  if (/lib\/dictionary/.test(file)) continue;
  const n = countArabic(src);
  if (n > 0) {
    rows.push({ file: file.replace(/^src\//, ""), n });
    total += n;
  }
}
rows.sort((a, b) => b.n - a.n);

if (process.argv.includes("--total")) {
  console.log(total);
} else {
  for (const r of rows) console.log(String(r.n).padStart(5), r.file);
  console.log(String(total).padStart(5), "TOTAL");
}
