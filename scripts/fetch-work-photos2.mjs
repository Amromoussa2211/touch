import { writeFileSync, readFileSync } from "node:fs";
const QUERIES = [
  ["updo", "updo hairstyle bridal", 10],
  ["color", "hair coloring salon", 8],
  ["facial", "facial treatment spa woman", 8],
  ["manicure", "manicure hand nail polish", 10],
];
const credits = JSON.parse(readFileSync("public/photos/work/CREDITS.json", "utf8"));
let added = 0;
for (const [tag, q, want] of QUERIES) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=${want + 8}&gsrnamespace=6&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=1000&format=json`;
  const j = await (await fetch(url, { headers: { "user-agent": "TouchDemo/1.0" } })).json();
  const pages = Object.values(j?.query?.pages ?? {});
  let n = 0;
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || !/^image\/(jpeg|png)$/.test(ii.mime ?? "")) continue;
    if ((ii.width ?? 0) < 800) continue;
    const md = ii.extmetadata ?? {};
    const lic = md.LicenseShortName?.value ?? "";
    if (!lic || /non-free|fair use/i.test(lic)) continue;
    const src = ii.thumburl?.split("?")[0] ?? ii.url;
    const name = `${tag}-${String(n + 1).padStart(2, "0")}.jpg`;
    try {
      const buf = Buffer.from(await (await fetch(src, { headers: { "user-agent": "TouchDemo/1.0" } })).arrayBuffer());
      if (buf.length < 15000) continue;
      writeFileSync(`public/photos/work/${name}`, buf);
      credits.push({ file: `/photos/work/${name}`, title: p.title, license: lic, author: (md.Artist?.value ?? "").replace(/<[^>]+>/g, "").trim(), page: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}` });
      n++; added++;
    } catch {}
    if (n >= want) break;
  }
  console.log(tag, n);
}
writeFileSync("public/photos/work/CREDITS.json", JSON.stringify(credits, null, 1));
console.log("added", added);
