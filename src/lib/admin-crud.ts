"use server";

/**
 * Super-admin CRUD for the platform: salons, their team, and their services.
 * Every action validates on the server with the same rules the form shows,
 * so a hand-made POST cannot slip an empty name or a negative price through.
 */

import { revalidatePath } from "./revalidate";
import { redirect } from "next/navigation";
import { db } from "./db";
import { currentUser } from "./session";
import { egp } from "./money";
import { asLocalPhone, CATEGORIES, validateSalon, validateService, validateStaff } from "./admin-validate";
import { notifySalonOwner } from "./notifications";
import { getMoney, monthlyPriceFor, trialPeriodFor } from "./money-settings";
import { CONFIG } from "./config";
import { canonicalDistrict } from "./districts";

export type FormState = {
  errors?: Record<string, string>;
  ok?: boolean;
  /** what she posted, handed back on a rejection so an uncontrolled form can show it again */
  values?: Record<string, string>;
};

async function requireAdmin() {
  const user = await currentUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");
  return user;
}

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(String(fd.get(k) ?? "").replace(/[^\d.-]/g, ""));

const EG_PHONE = /^01[0125]\d{8}$/;

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || `salon-${Math.random().toString(36).slice(2, 8)}`;
}

async function uniqueSlug(seed: string, ignoreId?: string): Promise<string> {
  let slug = slugify(seed);
  let i = 2;
  for (;;) {
    const clash = await db.salon.findUnique({ where: { slug }, select: { id: true } });
    if (!clash || clash.id === ignoreId) return slug;
    slug = `${slugify(seed)}-${i++}`;
  }
}


/** the shared rules, so the form and the action can never drift apart */

export async function createSalon(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const v = {
    name: txt(fd, "name"),
    nameEn: txt(fd, "nameEn"),
    type: txt(fd, "type"),
    district: canonicalDistrict(txt(fd, "district"), txt(fd, "country") || "EG"),
    districtEn: txt(fd, "districtEn"),
    address: txt(fd, "address"),
    addressEn: txt(fd, "addressEn"),
    phone: txt(fd, "phone"),
    tagline: txt(fd, "tagline"),
    taglineEn: txt(fd, "taglineEn"),
    coverPhoto: txt(fd, "coverPhoto"),
    openUntil: txt(fd, "openUntil") || "10 م",
    lat: txt(fd, "lat"),
    lng: txt(fd, "lng"),
    ownerName: txt(fd, "ownerName"),
  };
  const errors = validateSalon(v);
  if (Object.keys(errors).length) return { errors };

  const phone = asLocalPhone(v.phone);
  let owner = await db.user.findUnique({ where: { phone } });
  if (!owner) {
    owner = await db.user.create({
      data: { phone, name: v.ownerName || v.name, role: "SALON_OWNER", district: v.district, clientRating: 4.8 },
    });
  }

  const slug = await uniqueSlug(v.nameEn || v.name);
  const salon = await db.salon.create({
    data: {
      slug,
      name: v.name,
      nameEn: v.nameEn,
      type: v.type as any,
      tagline: v.tagline,
      taglineEn: v.taglineEn || null,
      bio: null,
      district: v.district,
      districtEn: v.districtEn || null,
      address: v.address,
      addressEn: v.addressEn || null,
      lat: Number(v.lat),
      lng: Number(v.lng),
      coverPhoto: v.coverPhoto,
      logoLetter: v.name.trim().slice(0, 1),
      openUntil: v.openUntil,
      servicePlace: v.type === "INDIVIDUAL" ? "CUSTOMER_PLACE" : "HER_PLACE",
      priceFrom: 0,
      whatsapp: phone.replace(/^0/, "20"),
      phone,
      ownerId: owner.id,
      status: "APPROVED",
      verified: true,
      hiddenFromSearch: false,
      isSuspended: false,
    },
    select: { id: true },
  });

  // a salon created by the admin starts on the free trial, not overdue: the row is what the
  // owner's card and the admin list read, so it has to exist from the first second
  const money = await getMoney();
  const trial = trialPeriodFor(money);
  await db.salonSubscription.create({
    data: { salonId: salon.id, price: monthlyPriceFor(money, v.type), status: "ACTIVE", startedAt: trial.startedAt, renewsAt: trial.renewsAt },
  });

  // the first service, when it was typed: a salon with no service priced above zero stays
  // out of search, so this is the shortest path from "created" to "visible"
  const serviceName = txt(fd, "serviceName");
  const servicePrice = Math.round(Number(txt(fd, "servicePrice")));
  const serviceMin = Math.round(Number(txt(fd, "serviceMin")));
  const serviceCategory = txt(fd, "serviceCategory") || "NAILS";
  if (serviceName.trim().length >= 2 && servicePrice > 0 && serviceMin >= 10) {
    await db.service.create({
      data: {
        salonId: salon.id,
        name: serviceName.trim(),
        price: servicePrice * 100,
        durationMin: serviceMin,
        category: serviceCategory as any,
        sortOrder: 0,
      },
    });
    await db.salon.update({ where: { id: salon.id }, data: { priceFrom: servicePrice * 100 } });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/salons");
  revalidatePath("/search");
  redirect(`/admin/salons/${salon.id}?created=1`);
}

export async function updateSalon(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = txt(fd, "id");
  const current = await db.salon.findUnique({ where: { id } });
  if (!current) return { errors: { form: "الصالون مش موجود" } };

  const v = {
    name: txt(fd, "name"),
    nameEn: txt(fd, "nameEn"),
    type: txt(fd, "type") || current.type,
    district: canonicalDistrict(txt(fd, "district"), txt(fd, "country") || "EG"),
    districtEn: txt(fd, "districtEn"),
    address: txt(fd, "address"),
    addressEn: txt(fd, "addressEn"),
    phone: txt(fd, "phone"),
    tagline: txt(fd, "tagline"),
    taglineEn: txt(fd, "taglineEn"),
    coverPhoto: txt(fd, "coverPhoto"),
    openUntil: txt(fd, "openUntil"),
    lat: txt(fd, "lat") || String(current.lat),
    lng: txt(fd, "lng") || String(current.lng),
    ownerName: "",
  };
  const errors = validateSalon(v, "update");
  if (Object.keys(errors).length) return { errors };

  await db.salon.update({
    where: { id },
    data: {
      name: v.name,
      nameEn: v.nameEn || null,
      district: v.district || current.district,
      districtEn: v.districtEn || null,
      address: v.address || current.address,
      addressEn: v.addressEn || null,
      tagline: v.tagline || current.tagline,
      taglineEn: v.taglineEn || null,
      coverPhoto: v.coverPhoto || current.coverPhoto,
      openUntil: v.openUntil || current.openUntil,
      phone: v.phone ? asLocalPhone(v.phone) : null,
      whatsapp: v.phone ? asLocalPhone(v.phone).replace(/^0/, "20") : current.whatsapp,
      lat: Number.isFinite(Number(v.lat)) && v.lat ? Number(v.lat) : current.lat,
      lng: Number.isFinite(Number(v.lng)) && v.lng ? Number(v.lng) : current.lng,
    },
  });
  revalidatePath(`/admin/salons/${id}`);
  revalidatePath("/search");
  return { ok: true };
}

export async function setSalonState(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const next = String(fd.get("next"));
  const data =
    next === "suspend"
      ? { isSuspended: true }
      : next === "activate"
        ? { isSuspended: false, hiddenFromSearch: false }
        : next === "hide"
          ? { hiddenFromSearch: true }
          : { hiddenFromSearch: false };
  await db.salon.update({ where: { id }, data });
  revalidatePath(`/admin/salons/${id}`);
  revalidatePath("/admin/salons");
  revalidatePath("/admin");
  revalidatePath("/search");
}


export async function createStaff(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const salonId = txt(fd, "salonId");
  const salon = await db.salon.findUnique({ where: { id: salonId }, select: { id: true, name: true } });
  if (!salon) return { errors: { form: "الصالون مش موجود" } };
  const v = { name: txt(fd, "staffName"), nameEn: txt(fd, "staffNameEn"), title: txt(fd, "staffTitle"), photo: txt(fd, "staffPhoto") };
  const errors = validateStaff(v);
  if (Object.keys(errors).length) return { errors };

  const count = await db.staffMember.count({ where: { salonId } });
  await db.staffMember.create({
    data: {
      salonId,
      name: v.name,
      nameEn: v.nameEn,
      title: v.title,
      titleEn: txt(fd, "staffTitleEn") || null,
      photo: v.photo,
      rating: 4.8,
      sortOrder: count,
    },
  });

  // someone joined the owner's team: the owner hears about it, the admin does not
  await notifySalonOwner(salonId, "STYLIST_JOINED", {
    name: v.name,
    nameEn: v.nameEn,
    title: v.title,
    titleEn: txt(fd, "staffTitleEn"),
    salon: salon.name,
  });

  revalidatePath(`/admin/salons/${salonId}`);
  return { ok: true };
}

export async function updateStaff(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = txt(fd, "id");
  const row = await db.staffMember.findUnique({ where: { id } });
  if (!row) return { errors: { form: "الكوافيرة مش موجودة" } };
  const v = { name: txt(fd, "staffName"), nameEn: txt(fd, "staffNameEn"), title: txt(fd, "staffTitle"), photo: txt(fd, "staffPhoto") };
  const errors = validateStaff(v);
  if (Object.keys(errors).length) return { errors };
  await db.staffMember.update({
    where: { id },
    data: { name: v.name, nameEn: v.nameEn, title: v.title, titleEn: txt(fd, "staffTitleEn") || null, photo: v.photo },
  });
  revalidatePath(`/admin/salons/${row.salonId}`);
  return { ok: true };
}

export async function setStaffActive(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const active = String(fd.get("active")) === "1";
  const row = await db.staffMember.update({ where: { id }, data: { isActive: active }, select: { salonId: true } });
  revalidatePath(`/admin/salons/${row.salonId}`);
}


export async function createService(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const salonId = txt(fd, "salonId");
  const salon = await db.salon.findUnique({ where: { id: salonId }, select: { id: true } });
  if (!salon) return { errors: { form: "الصالون مش موجود" } };
  const v = { svcName: txt(fd, "svcName"), svcNameEn: txt(fd, "svcNameEn"), svcCat: txt(fd, "svcCat") };
  const price = num(fd, "svcPrice");
  const duration = num(fd, "svcMin");
  const errors = validateService(v, price, duration);
  if (Object.keys(errors).length) return { errors };

  const count = await db.service.count({ where: { salonId } });
  await db.service.create({
    data: {
      salonId,
      name: v.svcName,
      nameEn: v.svcNameEn,
      price: egp(price),
      durationMin: duration,
      category: v.svcCat as any,
      note: txt(fd, "svcNote") || null,
      sortOrder: count,
    },
  });
  const cheapest = await db.service.findFirst({ where: { salonId, isActive: true }, orderBy: { price: "asc" }, select: { price: true } });
  if (cheapest) await db.salon.update({ where: { id: salonId }, data: { priceFrom: cheapest.price } });
  revalidatePath(`/admin/salons/${salonId}`);
  revalidatePath("/search");
  return { ok: true };
}

export async function updateService(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = txt(fd, "id");
  const row = await db.service.findUnique({ where: { id } });
  if (!row) return { errors: { form: "الخدمة مش موجودة" } };
  const v = { svcName: txt(fd, "svcName"), svcNameEn: txt(fd, "svcNameEn"), svcCat: txt(fd, "svcCat") };
  const price = num(fd, "svcPrice");
  const duration = num(fd, "svcMin");
  // her english name may be missing on a row the importer wrote: leaving it alone is not an error
  const errors = validateService(v, price, duration, { svcName: row.name, svcNameEn: row.nameEn });
  if (Object.keys(errors).length) return { errors };
  await db.service.update({
    where: { id },
    data: {
      name: v.svcName,
      nameEn: v.svcNameEn,
      price: egp(price),
      durationMin: duration,
      category: v.svcCat as any,
      note: txt(fd, "svcNote") || null,
    },
  });
  const cheapest = await db.service.findFirst({ where: { salonId: row.salonId, isActive: true }, orderBy: { price: "asc" }, select: { price: true } });
  if (cheapest) await db.salon.update({ where: { id: row.salonId }, data: { priceFrom: cheapest.price } });
  revalidatePath(`/admin/salons/${row.salonId}`);
  revalidatePath("/search");
  return { ok: true };
}

/** soft delete: a service with history is hidden, never removed, so past bookings keep their price */
export async function setServiceActive(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const active = String(fd.get("active")) === "1";
  const row = await db.service.update({ where: { id }, data: { isActive: active }, select: { salonId: true } });
  const cheapest = await db.service.findFirst({ where: { salonId: row.salonId, isActive: true }, orderBy: { price: "asc" }, select: { price: true } });
  if (cheapest) await db.salon.update({ where: { id: row.salonId }, data: { priceFrom: cheapest.price } });
  revalidatePath(`/admin/salons/${row.salonId}`);
  revalidatePath("/search");
}
