"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { bookingMessage } from "./whatsapp";
import { notifySalonOwner } from "./notifications";
import { ipKey, take } from "./rate-limit";

export async function createBooking(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/welcome");

  const salonId = String(formData.get("salonId") ?? "");
  const serviceId = String(formData.get("serviceId") ?? "");
  const iso = String(formData.get("startsAt") ?? "");
  const staffId = String(formData.get("staffId") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const addressNote = String(formData.get("addressNote") ?? "").trim();

  const salon = await db.salon.findUnique({ where: { id: salonId }, include: { owner: { select: { isActive: true } } } });
  const service = await db.service.findFirst({ where: { id: serviceId, salonId, isActive: true } });
  const startsAt = new Date(iso);
  if (!salon || !service || Number.isNaN(startsAt.getTime())) redirect("/search");

  // a script cannot fill the book with requests: six per customer per ten minutes,
  // and a looser ceiling per address so one person cannot do it from many accounts
  const perUser = await take(`book:user:${user.id}`, 6, 10 * 60 * 1000);
  if (!perUser.ok) redirect(`/salon/${salon.slug}/book?error=rate`);
  const perAddress = await take(await ipKey("book:ip"), 20, 10 * 60 * 1000);
  if (!perAddress.ok) redirect(`/salon/${salon.slug}/book?error=rate`);

  if (salon.isSuspended) redirect(`/salon/${salon.slug}?error=suspended`);
  // a deactivated account takes no new bookings, even from a link shared before
  if (salon.owner && !salon.owner.isActive) redirect(`/salon/${salon.slug}?error=suspended`);

  // a home-service stylist needs the full address on the booking itself, not just the district
  const homeService = salon.servicePlace === "CUSTOMER_PLACE" || salon.servicePlace === "BOTH";
  if (salon.type === "INDIVIDUAL" && homeService && address.length < 10) {
    redirect(`/salon/${salon.slug}/book?error=address`);
  }

  // the same customer cannot hold two requests at the same moment
  const mine = await db.booking.findFirst({
    where: { customerId: user.id, startsAt, status: { in: ["PENDING", "CONFIRMED"] } },
  });
  if (mine) redirect(`/salon/${salon.slug}/book?error=dup`);

  // "any stylist available" sends no staffId; a named one must belong to this salon
  const team = await db.staffMember.findMany({ where: { salonId, isActive: true }, orderBy: { sortOrder: "asc" } });
  const chosen = staffId ? (team.find((s) => s.id === staffId) ?? null) : null;
  if (staffId && !chosen) redirect(`/salon/${salon.slug}/book?error=slot`);

  const homeAddress = salon.type === "INDIVIDUAL" && homeService ? address : null;
  const homeNote = salon.type === "INDIVIDUAL" && homeService ? addressNote || null : null;
  // the pin the customer dropped on the map, when the booking happens at her place
  const rawLat = Number(String(formData.get("lat") ?? ""));
  const rawLng = Number(String(formData.get("lng") ?? ""));
  const picked =
    Number.isFinite(rawLat) && Number.isFinite(rawLng) && Math.abs(rawLat) <= 90 && Math.abs(rawLng) <= 180 && (rawLat !== 0 || rawLng !== 0)
      ? { lat: rawLat, lng: rawLng }
      : null;
  if (homeAddress && !picked) redirect(`/salon/${salon.slug}/book?error=pin`);

  // The slot is claimed inside a transaction, and the partial unique index on
  // (staffId, startsAt) is the final word if two requests race each other.
  let created: { id: string } | null = null;
  let conflict = false;
  try {
    created = await db.$transaction(async (tx) => {
      const taken = await tx.booking.findMany({
        where: { salonId, startsAt, status: { in: ["PENDING", "CONFIRMED"] } },
        select: { staffId: true },
      });
      const busy = new Set(taken.map((t) => t.staffId));
      // with no team on record, fall back to one booking per salon per instant
      const assigned = team.length === 0 ? null : (chosen ?? team.find((s) => !busy.has(s.id)) ?? null);
      if (team.length > 0 && !assigned) return null;
      if (team.length === 0 && taken.length > 0) return null;

      const text = bookingMessage({
        customerName: user.name,
        serviceName: service.name,
        startsAt,
        durationMin: service.durationMin,
        price: service.price,
        staffName: assigned?.name ?? null,
        timezone: salon.timezone,
        address: homeAddress,
        addressNote: homeNote,
      });

      return tx.booking.create({
        data: {
          salonId,
          customerId: user.id,
          serviceId,
          staffId: assigned?.id ?? null,
          startsAt,
          durationMin: service.durationMin,
          price: service.price,
          status: "PENDING",
          whatsappText: text,
          note: note || null,
          address: homeAddress,
          addressNote: homeNote,
          lat: homeAddress ? picked!.lat : null,
          lng: homeAddress ? picked!.lng : null,
        },
        select: { id: true },
      });
    });
  } catch (e: any) {
    if (e?.code === "P2002") conflict = true;
    else throw e;
  }
  if (conflict || !created) redirect(`/salon/${salon.slug}/book?error=slot`);

  // the salon hears about the request the moment it exists; the customer is not
  // told about a booking she just made herself
  await notifySalonOwner(salonId, "BOOKING_REQUEST", {
    customer: user.name,
    service: service.name,
    serviceEn: service.nameEn ?? service.name,
    startsAt,
    tz: salon.timezone,
  });

  revalidatePath("/bookings");
  revalidatePath("/owner");
  redirect(`/booking/${created.id}`);
}

/** customers may cancel up to 2 hours before the appointment */
const CANCEL_WINDOW_MS = 2 * 60 * 60 * 1000;

export async function cancelBooking(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const id = String(formData.get("id"));
  const booking = await db.booking.findUnique({
    where: { id },
    include: { service: { select: { name: true, nameEn: true } }, salon: { select: { timezone: true } } },
  });
  if (!booking || booking.customerId !== user.id) redirect("/bookings");

  const open = booking.status === "PENDING" || booking.status === "CONFIRMED";
  if (!open) redirect("/bookings?error=state");
  if (booking.startsAt.getTime() - Date.now() < CANCEL_WINDOW_MS) {
    redirect("/bookings?error=late");
  }
  await db.booking.update({ where: { id }, data: { status: "CANCELLED" } });

  // the salon loses a slot, so the salon is the one told
  await notifySalonOwner(booking.salonId, "BOOKING_CANCELLED", {
    customer: user.name,
    service: booking.service.name,
    serviceEn: booking.service.nameEn ?? booking.service.name,
    startsAt: booking.startsAt,
    tz: booking.salon.timezone,
  });

  revalidatePath("/bookings");
  revalidatePath("/owner");
  redirect("/bookings?cancelled=1");
}
