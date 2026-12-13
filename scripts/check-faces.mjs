import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const staff = await db.staffMember.findMany({ select: { name: true, photo: true, salonId: true } });
const bad = staff.filter(s => !s.photo || !s.photo.startsWith("/photos/team/"));
console.log("staff", staff.length, "non-portrait", bad.length, bad.slice(0,5));
const bySalon = new Map();
for (const s of staff) { const set = bySalon.get(s.salonId) ?? new Set(); if (set.has(s.photo)) console.log("DUPLICATE in salon", s.salonId, s.photo); set.add(s.photo); bySalon.set(s.salonId, set); }
const avatars = await db.salon.findMany({ where: { type: "INDIVIDUAL" }, select: { slug: true, avatarUrl: true } });
console.log("avatars non-portrait", avatars.filter(a => !a.avatarUrl?.startsWith("/photos/team/")).map(a=>a.slug));
console.log("sample", avatars.slice(0,3).map(a=>a.slug+" "+a.avatarUrl));
await db.$disconnect();
