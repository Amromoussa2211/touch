/**
 * One-off backfill: give the photos already stored the small copy the header plays.
 *
 * The app now makes that copy at upload time (720 px edge, JPEG 0.8) and keeps it beside the
 * full photo as "<name>-sm.jpg". Photos uploaded before that change have only the full file,
 * so the header still downloads the big one for them. This walks what is already in storage,
 * makes the missing siblings, and reports what it made and how many bytes it moved.
 *
 * It is not app code and it does not run on deploy: run it once, by hand.
 *
 *   node scripts/backfill-thumbs.mjs                 dry run against Supabase Storage
 *   node scripts/backfill-thumbs.mjs --apply         write the -sm objects
 *   node scripts/backfill-thumbs.mjs --local         dry run against UPLOAD_DIR on disk
 *   node scripts/backfill-thumbs.mjs --local --apply write them on disk
 *
 * Supabase env: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY
 * (SUPABASE_SERVICE_KEY is read too), SUPABASE_BUCKET (default "uploads").
 * Local env: UPLOAD_DIR (default "public/uploads").
 *
 * Resizing uses `sharp` when it is installed, otherwise `ffmpeg` when it is on PATH.
 */
import { mkdtemp, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";

const APPLY = process.argv.includes("--apply");
const LOCAL = process.argv.includes("--local");
const EDGE = 720;
const QUALITY = 80;
const IMG = /\.(jpe?g|png|webp)$/i;
const IS_SMALL = /-sm\.(jpe?g|png|webp)$/i;

const smallName = (name) => name.replace(IMG, "-sm.$1");

const URL_BASE = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_KEY ?? "";
const BUCKET = process.env.SUPABASE_BUCKET ?? process.env.SUPABASE_STORAGE_BUCKET ?? "uploads";
const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "public/uploads";

const mib = (n) => `${(n / 1048576).toFixed(2)} MiB`;
const kib = (n) => `${(n / 1024).toFixed(0)} kB`;

function auth(extra = {}) {
  return { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, ...extra };
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}: ${err.slice(0, 300)}`))));
  });
}

async function resizeWithFfmpeg(buf) {
  const dir = await mkdtemp(path.join(tmpdir(), "thumb-"));
  try {
    const inp = path.join(dir, "in");
    const outp = path.join(dir, "out.jpg");
    await writeFile(inp, buf);
    await run("ffmpeg", ["-y", "-loglevel", "error", "-i", inp, "-vf", `scale='min(${EDGE},iw)':-2`, "-q:v", "4", outp]);
    return await readFile(outp);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** the same picture, at most EDGE px on its long edge, as JPEG */
async function resize(buf) {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(buf)
      .rotate()
      .resize({ width: EDGE, height: EDGE, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: QUALITY })
      .toBuffer();
  } catch (err) {
    const missing = err?.code === "ERR_MODULE_NOT_FOUND" || /Cannot find package|sharp/i.test(String(err?.message));
    if (!missing) throw err;
  }
  return resizeWithFfmpeg(buf);
}

/* ------------------------------ Supabase Storage ------------------------------ */

async function listPrefix(prefix = "") {
  const out = [];
  let offset = 0;
  for (;;) {
    const res = await fetch(`${URL_BASE}/storage/v1/object/list/${BUCKET}`, {
      method: "POST",
      headers: auth({ "Content-Type": "application/json" }),
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
    });
    if (!res.ok) throw new Error(`list ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    const page = await res.json();
    if (!Array.isArray(page) || !page.length) break;
    for (const e of page) {
      const full = prefix ? `${prefix}/${e.name}` : e.name;
      if (!e.id) {
        out.push(...(await listPrefix(full)));
      } else {
        out.push({ name: full, size: e.metadata?.size ?? 0 });
      }
    }
    if (page.length < 1000) break;
    offset += page.length;
  }
  return out;
}

async function supabaseRead(name) {
  const res = await fetch(`${URL_BASE}/storage/v1/object/public/${BUCKET}/${name}`, { headers: auth() });
  if (!res.ok) throw new Error(`read ${name}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function supabaseWrite(name, bytes) {
  const res = await fetch(`${URL_BASE}/storage/v1/object/${BUCKET}/${name}`, {
    method: "POST",
    headers: auth({ "Content-Type": "image/jpeg", "x-upsert": "true", "cache-control": "31536000" }),
    body: bytes,
  });
  if (!res.ok) throw new Error(`write ${name}: ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`);
}

/* --------------------------------- local disk --------------------------------- */

async function walk(dir, prefix = "") {
  const out = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await walk(full, rel)));
    else out.push({ name: rel, size: (await readFile(full)).length });
  }
  return out;
}

/* ------------------------------------ main ------------------------------------ */

const useSupabase = !LOCAL;
if (useSupabase && (!URL_BASE || !SERVICE_KEY)) {
  console.error("backfill-thumbs: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set. Use --local to run against UPLOAD_DIR.");
  process.exit(1);
}

const where = useSupabase ? `bucket "${BUCKET}" at ${URL_BASE}` : `disk at ${UPLOAD_DIR}`;
console.log(`backfill-thumbs: ${APPLY ? "APPLY" : "dry run"} against ${where}`);

const objects = useSupabase ? await listPrefix() : await walk(UPLOAD_DIR);
const names = new Set(objects.map((o) => o.name));
const images = objects.filter((o) => IMG.test(o.name) && !IS_SMALL.test(o.name));
const haveSmall = images.filter((o) => names.has(smallName(o.name)));
const missing = images.filter((o) => !names.has(smallName(o.name)));

console.log(`objects: ${objects.length} · photos: ${images.length} · already have a small copy: ${haveSmall.length} · to make: ${missing.length}`);

let made = 0;
let skipped = 0;
let fullBytes = 0;
let smallBytes = 0;
let failed = 0;

for (const o of missing) {
  try {
    const full = useSupabase ? await supabaseRead(o.name) : await readFile(path.join(UPLOAD_DIR, o.name));
    const small = await resize(full);
    fullBytes += full.length;
    // a picture that is already small enough comes back bigger: leave that one alone
    if (small.length >= full.length) {
      skipped += 1;
      console.log(`  skip ${o.name} — the small copy would be ${kib(small.length)}, bigger than ${kib(full.length)}`);
      continue;
    }
    smallBytes += small.length;
    if (APPLY) {
      if (useSupabase) await supabaseWrite(smallName(o.name), small);
      else await writeFile(path.join(UPLOAD_DIR, smallName(o.name)), small);
    }
    made += 1;
    console.log(`  ${APPLY ? "made" : "would make"} ${o.name}: ${kib(full.length)} -> ${kib(small.length)}`);
  } catch (err) {
    failed += 1;
    console.error(`  failed ${o.name}: ${String(err).slice(0, 200)}`);
  }
}

console.log("");
console.log(`photos backfilled: ${made}${skipped ? ` · skipped: ${skipped}` : ""}${failed ? ` · failed: ${failed}` : ""}`);
if (made) {
  console.log(`storage: +${mib(smallBytes)} of small copies (${kib(smallBytes / made)} each), on top of ${mib(fullBytes)} of full files`);
  console.log(`header download for these ${made} photos: ${mib(fullBytes)} -> ${mib(smallBytes)} (${((1 - smallBytes / fullBytes) * 100).toFixed(0)}% less)`);
}
if (!APPLY) console.log("dry run: nothing was written. Re-run with --apply to write the small copies.");
