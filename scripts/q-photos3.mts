import { PrismaClient } from "@prisma/client";
import { existsSync } from "node:fs";
const db = new PrismaClient();
const ind = await db.salon.findMany({ where: { type: "INDIVIDUAL" }, select: { slug: true, photos: true, coverPhoto: true, galleryCount: true } });
let missing = 0;
for (const s of ind) {
  const miss = s.photos.filter((p) => !existsSync(`public${p}`));
  missing += miss.length + (existsSync(`public${s.coverPhoto}`) ? 0 : 1);
  console.log(s.slug, "photos:", s.photos.length, "distinct:", new Set(s.photos).size, "missing files:", miss.length);
}
const salons = await db.salon.findMany({ select: { photos: true } });
const allMissing = salons.flatMap((s) => s.photos).filter((p) => !existsSync(`public${p}`));
const staff = await db.staffMember.findMany({ select: { photo: true } });
console.log("salon photos missing files:", allMissing.length, "| staff missing:", staff.filter((s) => s.photo && !existsSync(`public${s.photo}`)).length, "| stylists missing:", missing);
await db.$disconnect();
