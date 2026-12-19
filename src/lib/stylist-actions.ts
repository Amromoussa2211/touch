"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser, SIGNUP_TYPE_COOKIE } from "./session";
import { isStoredImage } from "./storage";
import { cookies } from "next/headers";
import { COUNTRY_COOKIE } from "./country-pref";
import { countryOf, timezoneOf } from "./countries";
import { districtsForCountry } from "./districts";
import { normalizePhone } from "./phone";
import { translate } from "./i18n";
import { notify, notifyAdmins } from "./notifications";
import { getMoney, monthlyPriceFor, trialPeriodFor } from "./money-settings";
import { CONFIG } from "./config";
import { categoryFor } from "./specialties";

async function requireAdmin() {
  const user = await currentUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");
  return user;
}

function jsonList(value: FormDataEntryValue | null): any[] {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

type ServiceInput = { name: string; price: number; min: number };

/**
 * A woman applying to work on Touch as an individual stylist.
 * She fills her profile, her prices and her photos; nothing is visible to customers
 * until an admin approves her (status = PENDING, hidden from search).
 */
export async function submitStylistApplication(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  // the number keeps the type it signed up with: no customer account becomes a stylist
  if (user.role === "CUSTOMER") redirect("/join/stylist?error=type");
  // a salon applies through the same screen and the same action, told apart by this field
  if (String(formData.get("intent") ?? "") === "salon") return submitSalonApplication(user, formData);

  const country = ((await cookies()).get(COUNTRY_COOKIE)?.value ?? "EG").toUpperCase();
  const name = String(formData.get("name") ?? "").trim();
  const district = String(formData.get("district") ?? "").trim();
  // her own market decides the shape of the number: 01… in Egypt, the dial code elsewhere
  const whatsapp = normalizePhone(String(formData.get("whatsapp") ?? ""), country) ?? "";
  const bio = String(formData.get("bio") ?? "").trim();
  const servicePlace = String(formData.get("servicePlace") ?? "HER_PLACE");
  const specialties = jsonList(formData.get("specialties")).map((s) => String(s).trim()).filter(Boolean).slice(0, 8);
  const photos = jsonList(formData.get("photos")).map((p) => String(p)).filter(isStoredImage).slice(0, 6);
  const avatarRaw = String(formData.get("avatar") ?? "").trim();
  const avatarUrl = isStoredImage(avatarRaw) ? avatarRaw : null;
  const services: ServiceInput[] = jsonList(formData.get("services"))
    .map((s: any) => ({ name: String(s?.name ?? "").trim(), price: Math.round(Number(s?.price) * 100), min: Math.round(Number(s?.min)) }))
    .filter((s) => s.name.length >= 2 && s.price > 0 && s.min >= 10 && s.min <= 480)
    .slice(0, 10);

  const back = (code: string) => `/join/stylist?error=${code}`;
  if (name.length < 3) redirect(back("name"));
  if (district.length < 2) redirect(back("district"));
  if (!whatsapp) redirect(back("whatsapp"));
  if (bio.length < 20) redirect(back("bio"));
  if (!specialties.length) redirect(back("specialties"));
  if (!photos.length) redirect(back("photos"));
  if (!services.length) redirect(back("services"));
  if (!["HER_PLACE", "CUSTOMER_PLACE", "BOTH"].includes(servicePlace)) redirect(back("place"));

  // the pin she dropped on the map is her place on the platform
  const rawLat = Number(String(formData.get("lat") ?? ""));
  const rawLng = Number(String(formData.get("lng") ?? ""));
  const picked =
    Number.isFinite(rawLat) && Number.isFinite(rawLng) && Math.abs(rawLat) <= 90 && Math.abs(rawLng) <= 180 && (rawLat !== 0 || rawLng !== 0)
      ? { lat: rawLat, lng: rawLng }
      : null;
  if (!picked) redirect(back("pin"));
  const pickedAddress = String(formData.get("address") ?? "").trim();

  const existing = await db.salon.findUnique({ where: { ownerId: user.id } });
  if (existing && existing.status !== "REJECTED") redirect("/join/stylist/status");
  // one of her market's areas, or the one she already had, so a resubmission never blocks
  if (!districtsForCountry(country).includes(district) && district !== existing?.district) redirect(back("district"));

  const districtEn = translate("en", district);
  const data = {
    name,
    tagline: specialties.join(" · "),
    bio,
    specialties,
    photos,
    servicePlace,
    district,
    districtEn: districtEn === district ? null : districtEn,
    address: pickedAddress.length >= 5 ? pickedAddress : district,
    country,
    currency: countryOf(country).currency,
    timezone: timezoneOf(country),
    lat: picked.lat,
    lng: picked.lng,
    whatsapp,
    coverPhoto: photos[0],
    avatarUrl,
    logoLetter: name.slice(0, 1),
    galleryCount: photos.length,
    priceFrom: Math.min(...services.map((s) => s.price)),
    status: "PENDING" as const,
    rejectionReason: null,
    hiddenFromSearch: true,
    type: "INDIVIDUAL" as const,
  };

  let salonId: string;
  if (existing) {
    salonId = existing.id;
    await db.salon.update({ where: { id: existing.id }, data });
    await db.service.deleteMany({ where: { salonId: existing.id, bookings: { none: {} } } });
    await db.staffMember.deleteMany({ where: { salonId: existing.id } });
  } else {
    const salon = await db.salon.create({
      data: {
        ...data,
        slug: `stylist-${Math.random().toString(36).slice(2, 8)}`,
        distanceKm: 1.4,
        rating: 0,
        reviewCount: 0,
        verified: false,
        ownerId: user.id,
      },
    });
    salonId = salon.id;
  }

  await db.service.createMany({
    data: services.map((s, i) => ({ salonId, name: s.name, price: s.price, durationMin: s.min, category: categoryFor(specialties), sortOrder: i })),
  });
  await db.staffMember.create({ data: { salonId, name, title: "كوافيرة مستقلة", photo: photos[0], rating: 0, sortOrder: 0 } });

  // the platform is the one that has to look at this; the applicant is not told
  // about her own submission, she is already on the status screen
  const venue = await db.salon.findUnique({ where: { id: salonId }, select: { type: true } });
  if (venue?.type === "INDIVIDUAL") {
    await notifyAdmins("STYLIST_APPLICATION", { name, district });
  } else if (venue) {
    await notifyAdmins("SALON_REQUEST", { name, district });
  }

  revalidatePath("/admin/requests");
  redirect("/join/stylist/status?sent=1");
}

/**
 * A salon applying for its own page, through the same screen and the same action as a
 * stylist. Nothing shows in search until an admin approves it, exactly like a stylist.
 */
async function submitSalonApplication(user: { id: string }, formData: FormData): Promise<never> {
  const country = ((await cookies()).get(COUNTRY_COOKIE)?.value ?? "EG").toUpperCase();
  const name = String(formData.get("name") ?? "").trim();
  const nameEn = String(formData.get("nameEn") ?? "").trim();
  const tagline = String(formData.get("tagline") ?? "").trim();
  const taglineEn = String(formData.get("taglineEn") ?? "").trim();
  const district = String(formData.get("district") ?? "").trim();
  const whatsapp = normalizePhone(String(formData.get("whatsapp") ?? ""), country) ?? "";
  const phone = normalizePhone(String(formData.get("phone") ?? ""), country) ?? "";
  const cover = String(formData.get("cover") ?? "").trim();
  const photos = jsonList(formData.get("photos")).map((p) => String(p)).filter(isStoredImage).slice(0, 5);
  const services: ServiceInput[] = jsonList(formData.get("services"))
    .map((s: any) => ({ name: String(s?.name ?? "").trim(), price: Math.round(Number(s?.price) * 100), min: Math.round(Number(s?.min)) }))
    .filter((s) => s.name.length >= 2 && s.price > 0 && s.min >= 10 && s.min <= 480)
    .slice(0, 10);

  const back = (code: string) => `/join/salon?error=${code}`;
  if (name.length < 3) redirect(back("name"));
  if (nameEn.length < 3) redirect(back("nameEn"));
  if (tagline.length < 10) redirect(back("tagline"));
  if (taglineEn.length < 10) redirect(back("taglineEn"));
  if (!whatsapp) redirect(back("whatsapp"));
  if (!phone) redirect(back("phone"));
  if (!isStoredImage(cover)) redirect(back("cover"));
  if (!photos.length) redirect(back("photos"));
  if (!services.length) redirect(back("services"));

  const rawLat = Number(String(formData.get("lat") ?? ""));
  const rawLng = Number(String(formData.get("lng") ?? ""));
  const picked =
    Number.isFinite(rawLat) && Number.isFinite(rawLng) && Math.abs(rawLat) <= 90 && Math.abs(rawLng) <= 180 && (rawLat !== 0 || rawLng !== 0)
      ? { lat: rawLat, lng: rawLng }
      : null;
  if (!picked) redirect(back("pin"));
  const pickedAddress = String(formData.get("address") ?? "").trim();

  const existing = await db.salon.findUnique({ where: { ownerId: user.id } });
  if (existing && existing.status !== "REJECTED") redirect("/join/stylist/status");
  if (!districtsForCountry(country).includes(district) && district !== existing?.district) redirect(back("district"));

  const districtEn = translate("en", district);
  const data = {
    name,
    nameEn,
    tagline,
    taglineEn,
    district,
    districtEn: districtEn === district ? null : districtEn,
    address: pickedAddress.length >= 5 ? pickedAddress : district,
    country,
    currency: countryOf(country).currency,
    timezone: timezoneOf(country),
    lat: picked.lat,
    lng: picked.lng,
    whatsapp,
    phone,
    coverPhoto: cover,
    photos,
    logoLetter: name.slice(0, 1),
    galleryCount: photos.length,
    priceFrom: Math.min(...services.map((s) => s.price)),
    status: "PENDING" as const,
    rejectionReason: null,
    hiddenFromSearch: true,
    type: "SALON" as const,
  };

  let salonId: string;
  if (existing) {
    salonId = existing.id;
    await db.salon.update({ where: { id: existing.id }, data });
    await db.service.deleteMany({ where: { salonId: existing.id, bookings: { none: {} } } });
    await db.staffMember.deleteMany({ where: { salonId: existing.id } });
  } else {
    const salon = await db.salon.create({
      data: {
        ...data,
        slug: `salon-${Math.random().toString(36).slice(2, 8)}`,
        distanceKm: 1.4,
        rating: 0,
        reviewCount: 0,
        verified: false,
        ownerId: user.id,
      },
    });
    salonId = salon.id;
  }

  // the account must come out of this a salon that she owns. If it did not, stop here
  // instead of leaving her with half a page or a freelance profile she never asked for.
  const saved = await db.salon.findUnique({ where: { id: salonId }, select: { type: true, ownerId: true } });
  if (!saved || saved.ownerId !== user.id || saved.type !== "SALON") redirect(back("type"));

  await db.service.createMany({
    data: services.map((s, i) => ({ salonId, name: s.name, price: s.price, durationMin: s.min, category: categoryFor([]), sortOrder: i })),
  });

  await notifyAdmins("SALON_REQUEST", { name, district });
  revalidatePath("/admin/requests");
  // the signup is finished, so the type that chose this form has done its job
  (await cookies()).delete(SIGNUP_TYPE_COOKIE);
  redirect("/join/stylist/status?sent=1");
}

/** admin: approve a pending stylist. From here on she shows in search and gets the owner dashboard. */
export async function approveStylist(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const salon = await db.salon.findUnique({ where: { id } });
  if (!salon || salon.status === "APPROVED") redirect("/admin/requests");

  await db.salon.update({
    where: { id },
    data: { status: "APPROVED", hiddenFromSearch: false, rejectionReason: null, verified: true },
  });
  // approval is the moment the salon becomes real, so it also starts its free trial here:
  // the row is what the owner's card and the admin list read, and without it a salon that
  // signed itself up lands on "no subscription" the first time its owner opens the dashboard
  const existingSub = await db.salonSubscription.findUnique({ where: { salonId: salon.id } });
  if (!existingSub) {
    const money = await getMoney();
    const trial = trialPeriodFor(money);
    await db.salonSubscription.create({
      data: {
        salonId: salon.id,
        // a free stylist has no monthly fee: her row is created at 0, so the revenue figures
        // and every screen that reads the price agree with the promise on her page
        price: monthlyPriceFor(money, salon.type),
        status: "ACTIVE",
        startedAt: trial.startedAt,
        renewsAt: trial.renewsAt,
      },
    });
  }
  if (salon.ownerId) {
    await db.user.update({ where: { id: salon.ownerId }, data: { role: "SALON_OWNER" } });
    // the answer she has been waiting for
    await notify(salon.ownerId, "STYLIST_APPROVED", {});
  }
  revalidatePath("/admin/requests");
  revalidatePath("/search");
  redirect("/admin/requests?done=approved");
}

/** admin: reject with a reason the stylist can read and fix. */
export async function rejectStylist(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const reason = String(formData.get("reason") ?? "").trim();
  const salon = await db.salon.findUnique({ where: { id } });
  if (!salon || salon.status === "APPROVED") redirect("/admin/requests");
  if (reason.length < 5) redirect("/admin/requests?error=reason");

  await db.salon.update({
    where: { id },
    data: { status: "REJECTED", hiddenFromSearch: true, rejectionReason: reason },
  });
  if (salon.ownerId) await notify(salon.ownerId, "STYLIST_REJECTED", { reason });
  revalidatePath("/admin/requests");
  redirect("/admin/requests?done=rejected");
}

/** admin: send an already approved stylist back to review (profile edit needs a second look). */
export async function sendStylistToReview(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  await db.salon.update({ where: { id }, data: { status: "PENDING", hiddenFromSearch: true } });
  revalidatePath("/admin/requests");
  redirect("/admin/requests?done=pending");
}
