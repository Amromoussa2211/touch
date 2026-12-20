"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { bookingMessage } from "./whatsapp";
import { revalidatePath as revalidate } from "./revalidate";
import { cancelBookingReminders, notifySalonOwner, scheduleBookingReminders } from "./notifications";
import { ipKey, take } from "./rate-limit";
import { rulesFor, timeOffFor, weekFor } from "./hours";
import { getLocale } from "./locale";
import { pick } from "./i18n";
import { busyAround, bookableLeadMin, checkSlot, type SlotCheck } from "./slots";

/** the code the booking screen shows for a slot the engine refused */
function slotError(reason: Extract<SlotCheck, { ok: false }>["reason"]): string {
  if (reason === "closed") return "closed";
  if (reason === "timeoff") return "off";
  if (reason === "past") return "late";
  return "slot";
}

/**
 * A refused booking goes back to the form with the choices she already made on it.
 * Retyping the service, the stylist and the day because a time went stale is the kind
 * of loss that makes a customer give up, so every refusal carries them back.
 */
function backTo(base: string, error: string, picks: { service: string; staff: string; slot: string }): string {
  const q = new URLSearchParams({ error });
  if (picks.service) q.set("service", picks.service);
  if (picks.staff) q.set("staff", picks.staff);
  if (picks.slot) q.set("slot", picks.slot);
  return `${base}?${q}`;
}

/**
 * The booking itself, written as a function that returns where to go next instead of
 * redirecting. The exported action wraps it, so every outcome — including a throw the
 * app did not plan for — ends in a screen with a message rather than a button that
 * springs back or a spinner that never stops.
 */
async function placeBooking(formData: FormData): Promise<string> {
  const user = await currentUser();
  if (!user) return "/welcome";
  // the request text names the stylist the way the customer picked her on screen
  const locale = await getLocale();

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
  if (!salon || !service || Number.isNaN(startsAt.getTime())) return "/search";
  const back = `/salon/${salon.slug}/book`;
  // what the form sent, so a refusal can put it back instead of starting her over
  const picks = { service: serviceId, staff: staffId, slot: startsAt.toISOString() };

  // a script cannot fill the book with requests: six per customer per ten minutes,
  // and a looser ceiling per address so one person cannot do it from many accounts
  const perUser = await take(`book:user:${user.id}`, 6, 10 * 60 * 1000);
  if (!perUser.ok) return backTo(back, "rate", picks);
  const perAddress = await take(await ipKey("book:ip"), 20, 10 * 60 * 1000);
  if (!perAddress.ok) return backTo(back, "rate", picks);

  if (salon.isSuspended) return `/salon/${salon.slug}?error=suspended`;
  // a deactivated account takes no new bookings, even from a link shared before
  if (salon.owner && !salon.owner.isActive) return `/salon/${salon.slug}?error=suspended`;

  // a home-service stylist needs the full address on the booking itself, not just the district
  const homeService = salon.servicePlace === "CUSTOMER_PLACE" || salon.servicePlace === "BOTH";
  if (salon.type === "INDIVIDUAL" && homeService && address.length < 10) return backTo(back, "address", picks);

  // the same customer cannot hold two requests at the same moment
  const mine = await db.booking.findFirst({
    where: { customerId: user.id, startsAt, status: { in: ["PENDING", "CONFIRMED"] } },
  });
  if (mine) return backTo(back, "dup", picks);

  // "any stylist available" sends no staffId; a named one must belong to this salon
  const team = await db.staffMember.findMany({ where: { salonId, isActive: true }, orderBy: { sortOrder: "asc" } });
  const chosen = staffId ? (team.find((s) => s.id === staffId) ?? null) : null;
  if (staffId && !chosen) return backTo(back, "slot", picks);

  // the slot must exist in the salon's own week and the whole service must fit: open that
  // day, not a day off, and no stylist busy anywhere inside the interval, not just at its start
  const rules = rulesFor(salon);
  const window = { ttlMs: rules.pendingTtlMin * 60000, closeBeforeMs: rules.pendingCloseBeforeMin * 60000 };
  // the screen never offers a start inside the pending-close window, and the action refuses
  // one too: a form left open, a shared link or a stale tab must not create a request the
  // dispatcher is about to cancel before the salon can answer it
  const leadMin = bookableLeadMin(rules.pendingCloseBeforeMin);
  const week = await weekFor(salon);
  const timeOff = await timeOffFor(salonId);
  const verdict = checkSlot({
    tz: salon.timezone,
    week,
    timeOff,
    durationMin: service.durationMin,
    team: team.map((t) => t.id),
    busy: await busyAround(salonId, startsAt, 12, window),
    start: startsAt,
    wanted: chosen?.id ?? null,
    leadMin,
  });
  if (!verdict.ok) return backTo(back, slotError(verdict.reason), picks);

  const homeAddress = salon.type === "INDIVIDUAL" && homeService ? address : null;
  const homeNote = salon.type === "INDIVIDUAL" && homeService ? addressNote || null : null;
  // the pin the customer dropped on the map, when the booking happens at her place
  const rawLat = Number(String(formData.get("lat") ?? ""));
  const rawLng = Number(String(formData.get("lng") ?? ""));
  const picked =
    Number.isFinite(rawLat) && Number.isFinite(rawLng) && Math.abs(rawLat) <= 90 && Math.abs(rawLng) <= 180 && (rawLat !== 0 || rawLng !== 0)
      ? { lat: rawLat, lng: rawLng }
      : null;
  if (homeAddress && !picked) return backTo(back, "pin", picks);

  // The slot is claimed inside a transaction, and the partial unique index on
  // (staffId, startsAt) is the final word if two requests race each other. The interval
  // check below is the real guard: the index only knows the instant a booking starts.
  let created: { id: string } | null = null;
  let conflict = false;
  try {
    created = await db.$transaction(async (tx) => {
      const fresh = await busyAround(salonId, startsAt, 12, window);
      const again = checkSlot({
        tz: salon.timezone,
        week,
        timeOff,
        durationMin: service.durationMin,
        team: team.map((t) => t.id),
        busy: fresh,
        start: startsAt,
        wanted: chosen?.id ?? null,
        leadMin,
      });
      if (!again.ok) return null;
      const assigned = again.staffId ? team.find((s) => s.id === again.staffId) ?? null : null;

      const text = bookingMessage({
        customerName: user.name,
        serviceName: service.name,
        startsAt,
        durationMin: service.durationMin,
        price: service.price,
        staffName: assigned ? pick(locale, assigned.name, assigned.nameEn) : null,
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
  if (conflict || !created) return backTo(back, "slot", picks);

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
  return `/booking/${created.id}`;
}

/**
 * Confirming a booking is the one action in the customer flow that used to have no
 * failure surface: every planned answer is a redirect to ?error=<code>, and anything
 * else — a pool timeout inside the transaction, a killed invocation — left the person
 * with a button that sprang back and no message. It now always ends somewhere that says
 * what happened, and a failed attempt is retryable.
 */
export async function createBooking(formData: FormData) {
  let to: string;
  try {
    to = await placeBooking(formData);
  } catch (e) {
    console.error("[createBooking]", e instanceof Error ? e.message : e);
    const salonId = String(formData.get("salonId") ?? "");
    const salon = await db.salon.findUnique({ where: { id: salonId }, select: { slug: true } }).catch(() => null);
    const picks = {
      service: String(formData.get("serviceId") ?? ""),
      staff: String(formData.get("staffId") ?? "").trim(),
      slot: String(formData.get("startsAt") ?? ""),
    };
    to = salon?.slug ? backTo(`/salon/${salon.slug}/book`, "failed", picks) : "/bookings?error=failed";
  }
  redirect(to);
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
  // the reminders written when the salon confirmed are about a visit that is not happening
  await cancelBookingReminders(id);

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

/**
 * The customer moves her appointment instead of cancelling and starting again.
 * Same service, the same stylist when she is free, a slot the engine accepts, and
 * the salon is told because its day changed. The rule is the same as cancelling:
 * two hours before the appointment.
 */
export async function rescheduleBooking(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const locale = await getLocale();
  const id = String(formData.get("id") ?? "");
  const iso = String(formData.get("startsAt") ?? "");
  const next = new Date(iso);
  if (Number.isNaN(next.getTime())) redirect(`/booking/${id}/reschedule?error=slot`);

  const booking = await db.booking.findUnique({ where: { id }, include: { salon: true, service: true } });
  if (!booking || booking.customerId !== user.id) redirect("/bookings");
  if (booking.status !== "PENDING" && booking.status !== "CONFIRMED") redirect(`/booking/${id}?error=state`);
  const rules = rulesFor(booking.salon);
  if (booking.startsAt.getTime() - Date.now() < rules.rescheduleWindowMin * 60000) redirect(`/booking/${id}?error=late`);

  const limit = await take(`resched:user:${user.id}`, 8, 10 * 60 * 1000);
  if (!limit.ok) redirect(`/booking/${id}/reschedule?error=rate`);

  const team = await db.staffMember.findMany({ where: { salonId: booking.salonId, isActive: true }, orderBy: { sortOrder: "asc" } });
  const week = await weekFor(booking.salon);
  const timeOff = await timeOffFor(booking.salonId);
  const verdict = checkSlot({
    tz: booking.salon.timezone,
    week,
    timeOff,
    durationMin: booking.durationMin,
    team: team.map((t) => t.id),
    busy: await busyAround(booking.salonId, next, 12, { excludeBookingId: booking.id, ttlMs: rules.pendingTtlMin * 60000, closeBeforeMs: rules.pendingCloseBeforeMin * 60000 }),
    start: next,
    wanted: booking.staffId,
    leadMin: bookableLeadMin(rules.pendingCloseBeforeMin),
  });
  if (!verdict.ok) redirect(`/booking/${id}/reschedule?error=${slotError(verdict.reason)}`);

  // the moved booking keeps naming the same stylist, in the customer's own language
  const kept = team.find((t) => t.id === verdict.staffId) ?? null;
  const text = bookingMessage({
    customerName: user.name,
    serviceName: booking.service.name,
    startsAt: next,
    durationMin: booking.durationMin,
    price: booking.price,
    staffName: kept ? pick(locale, kept.name, kept.nameEn) : null,
    timezone: booking.salon.timezone,
    address: booking.address,
    addressNote: booking.addressNote,
  });

  await db.booking.update({
    where: { id },
    data: { startsAt: next, staffId: verdict.staffId, whatsappText: text },
  });

  // the reminders were written for the old moment: drop the unsent ones and write the new ones
  await cancelBookingReminders(booking.id);
  await scheduleBookingReminders({
    bookingId: booking.id,
    customerId: booking.customerId,
    startsAt: next,
    salon: booking.salon.name,
    salonEn: booking.salon.nameEn,
    service: booking.service.name,
    serviceEn: booking.service.nameEn,
    tz: booking.salon.timezone,
  });

  // her day moved: the salon is the one told, the customer just did it herself
  await notifySalonOwner(booking.salonId, "BOOKING_RESCHEDULED", {
    customer: user.name,
    service: booking.service.name,
    serviceEn: booking.service.nameEn ?? booking.service.name,
    startsAt: next,
    wasAt: booking.startsAt,
    tz: booking.salon.timezone,
  });

  revalidate("/owner");
  revalidate("/bookings");
  revalidate(`/booking/${id}`);
  redirect(`/booking/${id}?moved=1`);
}
