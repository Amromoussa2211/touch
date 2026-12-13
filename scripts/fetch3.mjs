import { writeFileSync, readFileSync } from "node:fs";
const Q = [
  ["hair", "bridal hairstyle updo wedding", 10],
  ["hair", "hair styling salon blow dry", 10],
  ["makeup", "bridal makeup application eyeshadow", 12],
  ["spa", "spa massage woman relaxing", 10],
];
const credits = JSON.parse(readFileSync("public/photos/work/CREDITS.json", "utf8"));
for (const [tag, q, want] of Q) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=${want + 10}&gsrnamespace=6&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=1000&format=json`;
  const j = await (await fetch(url, { headers: { "user-agent": "TouchDemo/1.0" } })).json();
  let n = 0;
  for (const p of Object.values(j?.query?.pages ?? {})) {
    const ii = p.imageinfo?.[0];
    if (!ii || !/^image\/(jpeg|png)$/.test(ii.mime ?? "") || (ii.width ?? 0) < 800) continue;
    const md = ii.extmetadata ?? {};
    const lic = md.LicenseShortName?.value ?? "";
    if (!lic || /non-free|fair use/i.test(lic)) continue;
    const src = ii.thumburl?.split("?")[0] ?? ii.url;
    const name = `${tag}b-${String(n + 1).padStart(2, "0")}.jpg`;
    try {
      const buf = Buffer.from(await (await fetch(src, { headers: { "user-agent": "TouchDemo/1.0" } })).arrayBuffer());
      if (buf.length < 20000) continue;
      writeFileSync(`public/photos/work/${name}`, buf);
      credits.push({ file: `/photos/work/${name}`, title: p.title, license: lic, author: (md.Artist?.value ?? "").replace(/<[^>]+>/g, "").trim(), page: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}` });
      n++;
    } catch {}
    if (n >= want) break;
  }
  console.log(tag, n);
}
writeFileSync("public/photos/work/CREDITS.json", JSON.stringify(credits, null, 1));
