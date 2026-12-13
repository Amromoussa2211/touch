"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";

async function ownedSalon() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "SALON_OWNER") redirect("/");
  const salon = await db.salon.findUnique({ where: { ownerId: user.id } });
  if (!salon) redirect("/");
  return salon;
}

/** keep the search card's "from" price equal to the cheapest visible service */
async function refreshPriceFrom(salonId: string) {
  const cheapest = await db.service.findFirst({
    where: { salonId, isActive: true },
    orderBy: { price: "asc" },
    select: { price: true },
  });
  if (cheapest) await db.salon.update({ where: { id: salonId }, data: { priceFrom: cheapest.price } });
}

function readService(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const durationMin = Number(formData.get("durationMin"));
  const pounds = Number(String(formData.get("price") ?? "").replace(/[^\d.]/g, ""));
  const category = String(formData.get("category") ?? "NAILS");
  const note = String(formData.get("note") ?? "").trim();
  const popular = String(formData.get("popular")) === "on";
  const valid =
    name.length >= 3 &&
    Number.isFinite(durationMin) &&
    durationMin >= 10 &&
    durationMin <= 480 &&
    Number.isFinite(pounds) &&
    pounds > 0 &&
    pounds <= 20000;
  return { name, durationMin, price: Math.round(pounds * 100), category, note, popular, valid };
}

export async function createService(formData: FormData) {
  const salon = await ownedSalon();
  const data = readService(formData);
  if (!data.valid) redirect("/owner/card?error=service");

  const last = await db.service.findFirst({ where: { salonId: salon.id }, orderBy: { sortOrder: "desc" } });
  await db.service.create({
    data: {
      salonId: salon.id,
      name: data.name,
      durationMin: data.durationMin,
      price: data.price,
      category: data.category as any,
      note: data.note || null,
      popular: data.popular,
      sortOrder: (last?.sortOrder ?? 0) + 1,
    },
  });
  await refreshPriceFrom(salon.id);
  revalidatePath("/owner/card");
  revalidatePath("/owner");
  revalidatePath(`/salon/${salon.slug}`);
  redirect("/owner/card?saved=1");
}

export async function updateService(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const existing = await db.service.findFirst({ where: { id, salonId: salon.id } });
  if (!existing) redirect("/owner/card");
  const data = readService(formData);
  if (!data.valid) redirect(`/owner/card?error=service&edit=${id}`);

  await db.service.update({
    where: { id },
    data: {
      name: data.name,
      durationMin: data.durationMin,
      price: data.price,
      category: data.category as any,
      note: data.note || null,
      popular: data.popular,
    },
  });
  await refreshPriceFrom(salon.id);
  revalidatePath("/owner/card");
  revalidatePath(`/salon/${salon.slug}`);
  redirect("/owner/card?saved=1");
}

/** hide instead of delete: past bookings keep their service row */
export async function toggleService(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const svc = await db.service.findFirst({ where: { id, salonId: salon.id } });
  if (!svc) redirect("/owner/card");
  await db.service.update({ where: { id }, data: { isActive: !svc.isActive } });
  await refreshPriceFrom(salon.id);
  revalidatePath("/owner/card");
  revalidatePath(`/salon/${salon.slug}`);
  redirect("/owner/card");
}

export async function deleteService(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const svc = await db.service.findFirst({ where: { id, salonId: salon.id } });
  if (!svc) redirect("/owner/card");
  const used = await db.booking.count({ where: { serviceId: id } });
  if (used > 0) redirect("/owner/card?error=inuse");
  await db.service.delete({ where: { id } });
  await refreshPriceFrom(salon.id);
  revalidatePath("/owner/card");
  revalidatePath(`/salon/${salon.slug}`);
  redirect("/owner/card?deleted=1");
}
