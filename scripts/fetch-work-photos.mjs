import { writeFileSync } from "node:fs";
const QUERIES = [
  ["hair", "hair salon hairstyle woman", 14],
  ["braids", "braided hairstyle", 8],
  ["nails", "manicure nails hands", 10],
  ["makeup", "makeup artist face", 10],
  ["lashes", "eyelash extensions", 6],
  ["spa", "spa massage treatment", 8],
];
const out = [];
for (const [tag, q, want] of QUERIES) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=${want + 6}&gsrnamespace=6&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=1000&format=json`;
  const r = await fetch(url, { headers: { "user-agent": "TouchDemo/1.0 (demo seed)" } });
  const j = await r.json();
  const pages = Object.values(j?.query?.pages ?? {});
  let n = 0;
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    if (!/^image\/(jpeg|png)$/.test(ii.mime ?? "")) continue;
    if ((ii.width ?? 0) < 800) continue;
    const src = ii.thumburl?.split("?")[0] ?? ii.url;
    const md = ii.extmetadata ?? {};
    const lic = md.LicenseShortName?.value ?? "unknown";
    if (/non-free|fair use/i.test(lic)) continue;
    const name = `${tag}-${String(n + 1).padStart(2, "0")}.jpg`;
    try {
      const buf = Buffer.from(await (await fetch(src, { headers: { "user-agent": "TouchDemo/1.0" } })).arrayBuffer());
      if (buf.length < 15000) continue;
      writeFileSync(`public/photos/work/${name}`, buf);
      out.push({ file: `/photos/work/${name}`, title: p.title, license: lic, author: (md.Artist?.value ?? "").replace(/<[^>]+>/g, "").trim(), page: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}` });
      n++;
    } catch (e) { /* skip one bad file, keep the rest */ }
    if (n >= want) break;
  }
  console.log(tag, n);
}
writeFileSync("public/photos/work/CREDITS.json", JSON.stringify(out, null, 1));
console.log("total", out.length);
