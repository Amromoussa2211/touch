"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { CONFIG } from "./config";
import { commissionForPayment, commissionRateFor, getMoney, pct } from "./money-settings";
import { cancelBookingReminders, notify, notifyAdmins, scheduleBookingReminders } from "./notifications";
import { clockToMin, rulesFor, timeOffFor, weekFor, WEEKDAY_AR } from "./hours";
import { utcFromZoned } from "./format";
import { asLocalPhone, validateSalon } from "./admin-validate";
import { isTeamPhoto } from "./photos";
import { deleteStoredImage } from "./storage";
import { imageStillReferenced } from "./photo-refs";
import { queuePhotoReview } from "./photo-review";
import { normalizePhone, phoneHint, phonePlaceholder } from "./phone";
import { busyAround, checkSlot } from "./slots";
import { audit } from "./audit";
import { reportError } from "./error-actions";
import type { Prisma } from "@prisma/client";
import type { FormState } from "./admin-crud";

const EG_PHONE = /^01[0125]\d{8}$/;

async function ownedSalon() {
  const user = await currentUser();
  if (!user) redirect("/login");
  // currentUser() already carries her salon row, so this used to be a round trip for nothing
  if (!user.salon) redirect("/");
  return user.salon;
}

export async function confirmBooking(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const booking = await db.booking.findUnique({
    where: { id },
    include: { service: { select: { name: true, nameEn: true } } },
  });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  // only a request that is genuinely still waiting may be confirmed: a second tap,
  // or a stale screen left open overnight, must not rewrite a cancelled or finished booking
  if (booking.status !== "PENDING") redirect(`/owner?error=state&now=${booking.status}`);
  await db.booking.update({ where: { id }, data: { status: "CONFIRMED" } });

  // the answer she is waiting for, then the two reminders her appointment needs
  await notify(booking.customerId, "BOOKING_CONFIRMED", {
    salon: salon.name,
    salonEn: salon.nameEn ?? salon.name,
    service: booking.service.name,
    serviceEn: booking.service.nameEn ?? booking.service.name,
    startsAt: booking.startsAt,
    tz: salon.timezone,
    bookingId: booking.id,
  });
  await scheduleBookingReminders({
    bookingId: booking.id,
    customerId: booking.customerId,
    startsAt: booking.startsAt,
    salon: salon.name,
    salonEn: salon.nameEn,
    service: booking.service.name,
    serviceEn: booking.service.nameEn,
    tz: salon.timezone,
  });

  revalidatePath("/owner");
  revalidatePath("/bookings");
  redirect("/owner?done=confirmed");
}

export async function declineBooking(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const booking = await db.booking.findUnique({
    where: { id },
    include: { service: { select: { name: true, nameEn: true } } },
  });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  // an apology answers a request that is still waiting, nothing else
  if (booking.status !== "PENDING") redirect(`/owner?error=state&now=${booking.status}`);
  await db.booking.update({ where: { id }, data: { status: "DECLINED" } });
  await cancelBookingReminders(id);

  await notify(booking.customerId, "BOOKING_DECLINED", {
    salon: salon.name,
    salonEn: salon.nameEn ?? salon.name,
    service: booking.service.name,
    serviceEn: booking.service.nameEn ?? booking.service.name,
    startsAt: booking.startsAt,
    tz: salon.timezone,
    bookingId: booking.id,
  });

  revalidatePath("/owner");
  revalidatePath("/bookings");
  redirect("/owner?done=declined");
}

/**
 * The visit happened and the money came in.
 *
 * The payment row, the booking's own state, the stamp and the commission line land in
 * the caller's transaction together, or none of them does. Both the pay screen and a
 * manual booking recorded as already paid come through here, so a stamp and a commission
 * are counted the same way whichever screen wrote them, and the commission stays its own
 * ledger line — never merged onto the booking price.
 */
async function settleVisit(
  tx: Prisma.TransactionClient,
  o: {
    bookingId: string;
    customerId: string;
    salonId: string;
    salonType: string;
    price: number;
    serviceName: string;
    method: "CASH" | "CARD";
    receiptSent: boolean;
    now: Date;
  }
): Promise<{ stamps: number; total: number; commission: number } | null> {
  const [existing, card] = await Promise.all([
    tx.payment.findUnique({ where: { bookingId: o.bookingId } }),
    tx.loyaltyCard.findUnique({ where: { salonId_customerId: { salonId: o.salonId, customerId: o.customerId } } }),
  ]);
  // the money is recorded once: a second tap is not a second payment
  if (existing) return null;

  // a full card stops at the limit and waits for the reward to be spent; it never counts past it
  const total = card?.total ?? CONFIG.loyaltyStampsRequired;
  const stamps = card ? Math.min(card.stamps + 1, total) : 1;
  // commission is its own ledger line, and only card payments carry it; the rate is a
  // money setting, read here so a booking records the rate it was charged at
  const money = await getMoney();
  const commission = commissionForPayment(o.price, o.salonType, o.method, money);

  await tx.payment.create({ data: { bookingId: o.bookingId, amount: o.price, method: o.method, receiptSent: o.receiptSent } });
  await tx.booking.update({ where: { id: o.bookingId }, data: { status: "COMPLETED", paymentMethod: o.method, paidAt: o.now } });
  if (card) {
    await tx.loyaltyCard.update({ where: { id: card.id }, data: { stamps, lastStampAt: o.now } });
  } else {
    await tx.loyaltyCard.create({
      data: { salonId: o.salonId, customerId: o.customerId, stamps: 1, total: CONFIG.loyaltyStampsRequired, lastStampAt: o.now },
    });
  }
  if (commission > 0) {
    await tx.ledgerEntry.create({
      data: {
        salonId: o.salonId,
        kind: "COMMISSION",
        amount: commission,
        bookingId: o.bookingId,
        description: `عمولة ${pct(commissionRateFor(money, o.salonType))}% (كارت) · حجز ${o.serviceName}`,
        occurredAt: o.now,
      },
    });
  }
  return { stamps, total, commission };
}

/** what both sides hear once a visit is settled: the stamp, and the platform's own line */
async function announceSettlement(o: {
  customerId: string;
  salonName: string;
  salonNameEn: string | null;
  stamps: number;
  total: number;
  commission: number;
}): Promise<void> {
  // the stamp is worth telling her about: a new one, or a full card waiting for its reward
  await notify(o.customerId, o.stamps >= o.total ? "LOYALTY_REWARD" : "LOYALTY_STAMP", {
    salon: o.salonName,
    salonEn: o.salonNameEn ?? o.salonName,
    stamps: o.stamps,
    total: o.total,
    left: Math.max(0, o.total - o.stamps),
  });
  // a payout event for the platform: the admin is told, the salon already knows
  if (o.commission > 0) {
    await notifyAdmins("COMMISSION_EARNED", { salon: o.salonName, salonEn: o.salonNameEn ?? o.salonName, amount: o.commission });
  }
}

/** the customer showed up; the visit is done even if the payment is recorded later */
export async function markAttended(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const booking = await db.booking.findUnique({ where: { id }, include: { service: { select: { name: true } } } });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  // attendance answers a confirmed appointment, and only once its time has passed
  if (booking.status !== "CONFIRMED" && booking.status !== "PENDING") redirect(`/owner?error=state&now=${booking.status}`);
  if (booking.startsAt.getTime() > Date.now()) redirect("/owner?error=early");
  await db.booking.update({ where: { id }, data: { status: "COMPLETED" } });
  await audit({ action: "BOOKING_ATTENDED", targetType: "Booking", targetId: id, detail: `${booking.service.name} · ${salon.name}` });

  revalidatePath("/owner");
  revalidatePath("/bookings");
  // she came: the visit is on the record, and the money is the next thing, on the screen
  // that already knows how to take it — the stamp and the commission follow from there
  redirect(`/owner/customers/${booking.customerId}/pay?booking=${id}&from=attended`);
}

export async function markNoShow(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const booking = await db.booking.findUnique({ where: { id }, include: { service: { select: { name: true } } } });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  // a no-show is recorded on an appointment that was still expected
  if (booking.status !== "CONFIRMED" && booking.status !== "PENDING") redirect(`/owner?error=state&now=${booking.status}`);
  if (booking.startsAt.getTime() > Date.now()) redirect("/owner?error=early");
  await db.booking.update({ where: { id }, data: { status: "NO_SHOW" } });
  // the visit did not happen, so its reminders are not owed
  await cancelBookingReminders(id);
  await audit({ action: "BOOKING_NO_SHOW", targetType: "Booking", targetId: id, detail: `${booking.service.name} · ${salon.name}` });
  revalidatePath("/owner");
  revalidatePath("/bookings");
  redirect("/owner?done=noshow");
}

/** the customer paid in the salon; we only record it. Touch never holds the money. */
export async function recordPayment(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const method = String(formData.get("method")) === "CARD" ? "CARD" : "CASH";
  const receipt = String(formData.get("receipt")) === "on";

  const booking = await db.booking.findUnique({ where: { id }, include: { service: true } });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  // a cancelled or declined appointment takes no money: the guard comes before the write
  if (booking.status === "CANCELLED" || booking.status === "DECLINED") {
    redirect(`/owner/customers/${booking.customerId}/pay?booking=${booking.id}&error=state`);
  }
  // recording the payment also records attendance, the stamp and the commission, so it waits
  // for the appointment like attendance does: money is taken in the salon at the visit
  if (booking.startsAt.getTime() > Date.now()) {
    redirect(`/owner/customers/${booking.customerId}/pay?booking=${booking.id}&error=early`);
  }

  const now = new Date();
  const settled = await db.$transaction((tx) =>
    settleVisit(tx, {
      bookingId: booking.id,
      customerId: booking.customerId,
      salonId: salon.id,
      salonType: salon.type,
      price: booking.price,
      serviceName: booking.service.name,
      method,
      receiptSent: receipt,
      now,
    })
  );
  if (settled) {
    await announceSettlement({
      customerId: booking.customerId,
      salonName: salon.name,
      salonNameEn: salon.nameEn,
      stamps: settled.stamps,
      total: settled.total,
      commission: settled.commission,
    });
    await audit({
      action: "PAYMENT_RECORDED",
      targetType: "Booking",
      targetId: booking.id,
      detail: `${booking.service.name} · ${method === "CARD" ? "كارت" : "كاش"} · ${settled.commission > 0 ? `عمولة ${settled.commission}` : "من غير عمولة"}`,
    });
  }

  revalidatePath("/owner");
  revalidatePath("/owner/customers");
  redirect(`/owner/customers/${booking.customerId}?paid=1`);
}

/**
 * The owner's own note on a client: what she likes, what she is allergic to.
 *
 * It answers instead of redirecting. The old version posted, wrote the row and redirected
 * to `?saved=1`, which the page never read: a save that landed and a save that never left
 * the phone looked exactly the same on the screen, and an empty box or a failed write said
 * nothing at all. Now every outcome comes back as a state the form can show — saved, empty,
 * too long, not her client, or the write failed — and the note is only called saved when the
 * row is in the database.
 */
const NOTE_MAX = 1000;

export async function saveNote(_prev: FormState, fd: FormData): Promise<FormState> {
  const salon = await ownedSalon();
  const customerId = String(fd.get("customerId") ?? "");
  const text = String(fd.get("text") ?? "").trim();
  const keep = { values: { text } };

  if (!customerId) return { ...keep, errors: { note: "العميلة مش محددة — افتحي ملفها تاني وجربي." } };
  if (!text) return { ...keep, errors: { note: "اكتبي الملاحظة الأول، وبعدين احفظيها." } };
  if (text.length > NOTE_MAX) return { ...keep, errors: { note: `الملاحظة طويلة — أقصى ${NOTE_MAX} حرف.` } };

  // a client is someone this salon has actually booked: a form can name any id
  const hers = await db.booking.findFirst({ where: { salonId: salon.id, customerId }, select: { id: true } });
  if (!hers) return { ...keep, errors: { note: "العميلة دي مش من عميلات الصالون." } };

  try {
    await db.customerNote.upsert({
      where: { salonId_customerId: { salonId: salon.id, customerId } },
      create: { salonId: salon.id, customerId, text },
      update: { text },
    });
  } catch (e) {
    // the owner sees it, and so does the admin's error screen — a note that silently
    // vanished is worse than one that says it did not save
    const message = e instanceof Error ? e.message : String(e);
    console.error("[saveNote]", message);
    await reportError({ message: `saveNote: ${message}`, path: `/owner/customers/${customerId}` });
    return { ...keep, errors: { note: "الملاحظة ماحصلتش. جرّبي تاني، ولو فضلت مش بتتحفظ كلمي الدعم." } };
  }

  revalidatePath(`/owner/customers/${customerId}`);
  revalidatePath("/owner/customers");
  return { ok: true, values: { text } };
}

/**
 * A booking the salon makes itself: a phone call, a walk-in, a regular who always comes
 * on the same day. It is a real booking from the moment it exists — it holds its slot, it
 * is in the salon's day and in the client's list, and it carries the stamp and the
 * commission of any other visit. `source: "salon"` is what says who made it.
 *
 * Two rules the customer's own flow does not have:
 *  - it cannot be put in the past. A slot behind us is not a booking, it is a hole in
 *    the calendar that nothing can answer.
 *  - the two-hour lead the booking screen enforces does not apply. That rule exists
 *    because a request the salon cannot answer before the slot is a request the dispatcher
 *    will cancel; a visit the salon is recording itself was never waiting for an answer.
 *    Ten minutes of slack are allowed so a form being filled in right now still submits.
 */
const MANUAL_GRACE_MIN = 10;

export async function addManualBooking(_prev: FormState, fd: FormData): Promise<FormState> {
  const salon = await ownedSalon();
  const txt = (k: string) => String(fd.get(k) ?? "").trim();
  const name = txt("name");
  const rawPhone = txt("phone");
  const serviceId = txt("serviceId");
  const staffId = txt("staffId");
  const when = txt("startsAt");
  const paid = txt("paid") || "no";

  const errors: Record<string, string> = {};
  const keep = () => {
    const values: Record<string, string> = {};
    for (const [k, v] of fd.entries()) if (typeof v === "string") values[k] = v;
    return values;
  };

  if (name.length < 2) errors.name = "اسم العميلة مطلوب";
  // the number is stored the way the login screen reads it, so she can sign in with it later
  const phone = normalizePhone(rawPhone, salon.country);
  if (!phone) errors.phone = "رقم موبايل مش صحيح";

  const service = await db.service.findFirst({ where: { id: serviceId, salonId: salon.id, isActive: true } });
  if (!service) errors.serviceId = "اختاري الخدمة";

  // "2026-12-19T17:30" is the salon's own wall clock, never the server's
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(when);
  const startsAt = m ? utcFromZoned(salon.timezone, Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])) : null;
  if (!startsAt || Number.isNaN(startsAt.getTime())) errors.startsAt = "اختاري التاريخ والوقت";

  const method: "CASH" | "CARD" | null = paid === "CASH" || paid === "CARD" ? paid : null;
  if (paid !== "no" && !method) errors.paid = "اختاري طريقة الدفع";

  if (Object.keys(errors).length) return { errors, values: keep() };
  const start = startsAt!;

  // the salon can only book its own team, and "any stylist" is the empty choice
  const team = await db.staffMember.findMany({ where: { salonId: salon.id, isActive: true }, orderBy: { sortOrder: "asc" } });
  if (staffId && !team.some((t) => t.id === staffId)) return { errors: { staffId: "الكوافيرة دي مش في فريقك" }, values: keep() };

  const rules = rulesFor(salon);
  const verdict = checkSlot({
    tz: salon.timezone,
    week: await weekFor(salon),
    timeOff: await timeOffFor(salon.id),
    durationMin: service!.durationMin,
    team: team.map((t) => t.id),
    busy: await busyAround(salon.id, start, 12, { ttlMs: rules.pendingTtlMin * 60000, closeBeforeMs: rules.pendingCloseBeforeMin * 60000 }),
    start,
    wanted: staffId || null,
    leadMin: -MANUAL_GRACE_MIN,
  });
  if (!verdict.ok) {
    const why =
      verdict.reason === "past"
        ? "الوقت ده فات — الحجز اليدوي بيتسجل من دلوقتي ورايح"
        : verdict.reason === "closed"
          ? "الصالون قافل في الوقت ده — راجعي مواعيد الشغل"
          : verdict.reason === "timeoff"
            ? "اليوم ده أجازة في مواعيدك"
            : "في حجز تاني في نفس الوقت";
    return { errors: { startsAt: why }, values: keep() };
  }

  // the money can only be recorded for a visit that happened; a future one takes it at the visit
  if (method && start.getTime() > Date.now()) {
    return { errors: { paid: "الحجز ده لسه مجاش — سجلي الدفع وقت الزيارة" }, values: keep() };
  }

  const existing = phone ? await db.user.findUnique({ where: { phone } }) : null;
  // one phone number is one account, and an account that runs a salon is not a client
  if (existing && existing.role !== "CUSTOMER") {
    return { errors: { phone: "الرقم ده مسجل كحساب صالون أو كوافيرة — استخدمي رقم تاني" }, values: keep() };
  }

  const now = new Date();
  let created: { id: string; customerId: string; settled: { stamps: number; total: number; commission: number } | null } | null = null;
  try {
    created = await db.$transaction(async (tx) => {
      const customer = existing ?? (await tx.user.create({ data: { phone: phone!, name, role: "CUSTOMER" } }));
      const booking = await tx.booking.create({
        data: {
          salonId: salon.id,
          customerId: customer.id,
          serviceId: serviceId,
          staffId: verdict.staffId,
          startsAt: start,
          durationMin: service!.durationMin,
          price: service!.price,
          // a paid visit is being recorded after the fact, so it is finished already
          status: method ? "COMPLETED" : "CONFIRMED",
          paymentMethod: method,
          paidAt: method ? now : null,
          source: "salon",
          whatsappText: "",
          note: txt("note") || null,
        },
        select: { id: true, customerId: true },
      });
      const settled = method
        ? await settleVisit(tx, {
            bookingId: booking.id,
            customerId: customer.id,
            salonId: salon.id,
            salonType: salon.type,
            price: service!.price,
            serviceName: service!.name,
            method,
            receiptSent: true,
            now,
          })
        : null;
      return { ...booking, settled };
    });
  } catch (e: any) {
    // the partial unique index on (staffId, startsAt) is the last word if two saves race
    if (e?.code === "P2002") return { errors: { startsAt: "في حجز تاني في نفس الوقت" }, values: keep() };
    console.error("[addManualBooking]", e instanceof Error ? e.message : e);
    return { errors: { startsAt: "الحجز مكنش يتسجل — جرّبي تاني" }, values: keep() };
  }

  // she has the booking in her own list from now on, and she is told who put it there
  await notify(created.customerId, "BOOKING_MANUAL", {
    salon: salon.name,
    salonEn: salon.nameEn ?? salon.name,
    service: service!.name,
    serviceEn: service!.nameEn ?? service!.name,
    startsAt: start,
    tz: salon.timezone,
    bookingId: created.id,
  });

  if (method && created.settled) {
    await announceSettlement({
      customerId: created.customerId,
      salonName: salon.name,
      salonNameEn: salon.nameEn,
      stamps: created.settled.stamps,
      total: created.settled.total,
      commission: created.settled.commission,
    });
  }

  await audit({
    action: "BOOKING_MANUAL",
    targetType: "Booking",
    targetId: created.id,
    detail: `${service!.name} · ${method ? (method === "CARD" ? "مدفوع كارت" : "مدفوع كاش") : "لسه متدفعش"}`,
  });

  revalidatePath("/owner");
  revalidatePath("/owner/customers");
  revalidatePath("/bookings");
  redirect(`/owner?tab=today&done=manual`);
}

/** an owner staffs her own salon: a name, a phone, and a login she can switch off */
export async function addTeamMember(_prev: FormState, fd: FormData): Promise<FormState> {
  // her own page posts here with intent=profile: the save rides on an action this
  // route already ships, so the deployment does not gain a server action for it
  if (String(fd.get("intent") ?? "") === "profile") return saveSalonProfile(fd);
  const salon = await ownedSalon();
  const name = String(fd.get("name") ?? "").trim();
  const phone = asLocalPhone(String(fd.get("phone") ?? ""));
  const errors: Record<string, string> = {};
  if (name.length < 3) errors.name = "الاسم ٣ حروف على الأقل";
  if (!EG_PHONE.test(phone)) errors.phone = "رقم مصري صحيح (١١ رقم ويبدأ بـ 01)";
  if (Object.keys(errors).length) return { errors };

  const existing = await db.user.findUnique({ where: { phone }, include: { salon: true } });
  if (existing?.salon) return { errors: { phone: "الرقم ده لصاحبة صفحة، مش ينفع يتضاف كعضوة فريق" } };
  if (existing) {
    const elsewhere = await db.staffMember.findFirst({ where: { userId: existing.id } });
    if (elsewhere) {
      return { errors: { phone: elsewhere.salonId === salon.id ? "العضوة دي في فريقك بالفعل" : "العضوة دي في فريق صالون تاني" } };
    }
  }
  // she signs in with her own phone and lands in the customer app; the only path to a
  // page of her own stays the gated join flow, which never runs from here
  const user = existing ?? (await db.user.create({ data: { phone, name, role: "CUSTOMER" } }));
  const count = await db.staffMember.count({ where: { salonId: salon.id } });
  // her photo, when she gave one: an upload this app stored, or one of the presets. Never a
  // link from somewhere else.
  const pickedPhoto = String(fd.get("photo") ?? "").trim();
  const photo = pickedPhoto && (storedImage(pickedPhoto) || isTeamPhoto(pickedPhoto)) ? pickedPhoto : null;
  const created = await db.staffMember.create({
    data: { salonId: salon.id, userId: user.id, name, title: "عضوة فريق", photo, sortOrder: count + 1 },
  });
  // a new photo waits for a person before it is published; a stock portrait is the
  // platform's own art and goes up as it is
  if (photo && storedImage(photo)) {
    await queuePhotoReview({ targetType: "STAFF_PHOTO", targetId: created.id, salonId: salon.id, image: photo, submittedBy: salon.ownerId });
    revalidatePath("/admin/moderation");
  }
  revalidatePath("/owner/card");
  revalidatePath(`/salon/${salon.slug}`);
  revalidatePath("/search");
  return { ok: true };
}

/** switch a team member off: she leaves the bookable team, and her login with it */export async function setTeamMemberActive(fd: FormData) {
  const salon = await ownedSalon();
  const id = String(fd.get("id") ?? "");
  const active = String(fd.get("active") ?? "") === "1";
  const member = await db.staffMember.findUnique({ where: { id }, include: { user: { include: { salon: true } } } });
  // an owner only ever acts on her own team
  if (!member || member.salonId !== salon.id) redirect("/owner/card");
  await db.staffMember.update({ where: { id }, data: { isActive: active } });
  // her account follows only when this team is all she has: never take down a salon she owns
  if (member.userId && !member.user?.salon) {
    await db.user.update({ where: { id: member.userId }, data: { isActive: active } });
  }
  revalidatePath("/owner/card");
  revalidatePath(`/salon/${salon.slug}`);
  revalidatePath("/search");
  redirect(`/owner/card?done=${active ? "member-on" : "member-off"}`);
}

/** a team member's own row, editable after she is added: her name, her specialty, her photo */
export async function updateTeamMember(fd: FormData) {
  const salon = await ownedSalon();
  const id = String(fd.get("id") ?? "");
  const member = await db.staffMember.findUnique({ where: { id } });
  // an owner only ever touches her own team
  if (!member || member.salonId !== salon.id) redirect("/owner/card");
  const name = String(fd.get("name") ?? "").trim();
  const title = String(fd.get("title") ?? "").trim();
  // her name is what customers read, so it cannot be emptied; the photo and the specialty can
  if (name.length < 3) redirect("/owner/card?error=member-name");
  const picked = String(fd.get("photo") ?? "").trim();
  const photo = picked && (storedImage(picked) || isTeamPhoto(picked)) ? picked : null;
  await db.staffMember.update({
    where: { id },
    data: { name, title: title || member.title, photo },
  });
  // only a photo she just uploaded queues: keeping the old one, or picking a stock
  // portrait, is not a new picture to look at
  if (photo && photo !== member.photo && storedImage(photo)) {
    await queuePhotoReview({ targetType: "STAFF_PHOTO", targetId: id, salonId: salon.id, image: photo, submittedBy: salon.ownerId });
    revalidatePath("/admin/moderation");
  }
  revalidatePath("/owner/card");
  revalidatePath(`/salon/${salon.slug}`);
  revalidatePath("/search");
  redirect("/owner/card?done=member-saved");
}

/** "https://mysalon.com/" typed by hand becomes "mysalon.com", the shape the card links from */
function cleanSite(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");
}

type Platform = "instagram" | "tiktok" | "x" | "facebook";

/** every shape a channel arrives in: the short links and the old names included */
const HANDLE_DOMAIN: Record<Platform, string> = {
  instagram: "instagram\\.com|instagr\\.am",
  tiktok: "tiktok\\.com",
  x: "x\\.com|twitter\\.com",
  facebook: "facebook\\.com|m\\.facebook\\.com|fb\\.com|fb\\.me",
};

/** "@layla.beauty", "layla.beauty", "fb.com/layla.beauty" or the full profile URL all become one handle */
function cleanHandle(raw: string, platform: Platform): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(new RegExp(`^(${HANDLE_DOMAIN[platform]})\\/`, "i"), "")
    .replace(/^@+/, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
}

/**
 * One channel, cleaned and judged - but only when she typed something new. A value posted
 * back exactly as the row holds it keeps the row's own text, even when it predates the rule:
 * 56 of the salons the importer filled in carry a handle this rule would refuse (a dot in an
 * x handle, an fb.com short link), and one of those must never stop her saving her address.
 */
function channel(raw: string, stored: string | null, platform: Platform, pattern: RegExp) {
  const typed = raw.trim();
  if (typed === (stored ?? "").trim()) return { value: stored || null, bad: false };
  const clean = cleanHandle(typed, platform);
  if (!clean) return { value: null, bad: false };
  return { value: clean, bad: !pattern.test(clean) };
}

/** a cover is one of the stock photos the admin form offers, or a file this app stored */
// the stock set, and the team portraits under /photos/team/ that the seeded stylist
// pages use as their cover: both are photos this app ships, so a save must not refuse them
const STOCK_COVER = /^\/photos\/(?:[a-z0-9_-]+\/)?[a-z0-9_-]+\.jpg$/;

/**
 * A photo this app stored: a file under /uploads, or an object in the Supabase bucket.
 * Written out here rather than imported from the storage module, because this module is
 * already part of the owner route's function and the deployment is at its function cap.
 */
function storedImage(url: string): boolean {
  if (url.startsWith("/uploads/")) return true;
  const base = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  if (!base) return false;
  const bucket = process.env.SUPABASE_BUCKET ?? process.env.SUPABASE_STORAGE_BUCKET ?? "uploads";
  return url.startsWith(`${base}/storage/v1/object/public/${bucket}/`);
}

/** one JSON array of strings from a form field, trimmed, empty ones dropped, capped */
function listField(fd: FormData, key: string, max: number): string[] {
  try {
    const raw: unknown = JSON.parse(String(fd.get(key) ?? "[]"));
    if (!Array.isArray(raw)) return [];
    return raw.map((v) => String(v).trim()).filter(Boolean).slice(0, max);
  } catch {
    return [];
  }
}

/** how many photos the swipe on her page carries: enough to show the work, light enough to load */
const MAX_GALLERY_PHOTOS = 8;

/**
 * Her gallery: the photos that swipe across the top of her page, in the order she sets.
 *
 * Only a photo this app stored, or one of the stock set, may enter the list, so a hand-made
 * POST cannot point her page at a URL someone else controls. The cover stays its own field
 * and is always the first frame, so what is saved here is the set after it.
 */
export async function saveGalleryPhotos(_prev: FormState, fd: FormData): Promise<FormState> {
  const salon = await ownedSalon();
  const wanted = listField(fd, "photos", MAX_GALLERY_PHOTOS);
  if (wanted.some((u) => !storedImage(u) && !STOCK_COVER.test(u))) {
    return { errors: { photos: "صورة غير معروفة — ارفعيها تاني من جهازك" } };
  }
  const photos = [...new Set(wanted)].slice(0, MAX_GALLERY_PHOTOS);
  const dropped = salon.photos.filter((u) => !photos.includes(u) && u !== salon.coverPhoto);
  await db.salon.update({ where: { id: salon.id }, data: { photos } });
  // the row is saved first: freeing the bytes is housekeeping. A photo that anything still
  // shows - her avatar, a team member, a shop item, a cover, another salon - keeps its bytes,
  // because the photo she took off this one list is often the one her page shows elsewhere.
  for (const url of dropped) {
    if (await imageStillReferenced(url)) continue;
    await deleteStoredImage(url);
  }
  revalidatePath("/owner/card");
  revalidatePath(`/salon/${salon.slug}`);
  return { ok: true };
}

/**
 * Her own page, edited by her. It is reached through addTeamMember's profile branch
 * below rather than exported on its own, so the deployment gains no server action.
 *
 * Hers to own: the two names, the tagline, the description and specialties (a free
 * stylist's page draws those), her phone and WhatsApp, her address and pin, her
 * cover photo, and the hour she closes.
 *
 * Never read from this form, always taken from the row: the plan and commission
 * (money), the approval status and suspension (platform), the venue type, and the
 * district - the district is the search facet that decides which customers find
 * her, so moving her belongs to the admin.
 */
async function saveSalonProfile(fd: FormData): Promise<FormState> {
  const salon = await ownedSalon();
  const txt = (k: string) => String(fd.get(k) ?? "").trim();

  const v = {
    name: txt("name"),
    nameEn: txt("nameEn"),
    type: salon.type,
    // the admin's field: passed through unchanged so the shared rules see the real value
    district: salon.district,
    districtEn: salon.districtEn ?? "",
    address: txt("address"),
    addressEn: txt("addressEn"),
    phone: txt("phone"),
    tagline: txt("tagline"),
    taglineEn: txt("taglineEn"),
    coverPhoto: txt("coverPhoto"),
    openUntil: txt("openUntil"),
    lat: txt("lat") || String(salon.lat),
    lng: txt("lng") || String(salon.lng),
  };

  // the admin form's own rules: a hand-made POST cannot slip past what the screen shows
  const errors = validateSalon(v, "update");

  // an empty or invisible name must never blank the card and the public page. Counted on
  // the letters that actually show, so spaces or zero-width marks do not pass as a name
  const visibleName = v.name.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, "").trim();
  if (visibleName.length < 2) errors.name = "اسم الصالون مطلوب (حرفين على الأقل)";

  // a value she empties is either saved empty (the optional ones) or refused with a message.
  // It is never quietly replaced by what was there before: that made an edit look saved.
  if (!v.tagline.trim()) errors.tagline = "الوصف القصير مطلوب — دي الجملة اللي بتظهر تحت اسمك";
  if (!v.address.trim()) errors.address = "العنوان مطلوب";

  const bio = txt("bio");
  const bioEn = txt("bioEn");
  if (bio.length > 600) errors.bio = "الوصف طويل — خليه ٦٠٠ حرف أو أقل";

  const whatsappInput = txt("whatsapp");
  if (whatsappInput && !EG_PHONE.test(asLocalPhone(whatsappInput))) {
    errors.whatsapp = "رقم واتساب مصري صحيح (١١ رقم ويبدأ بـ 01)";
  }

  // a cover has to be a photo this app stored, or one of the stock photos: never a URL a POST names
  if (v.coverPhoto && !storedImage(v.coverPhoto) && !STOCK_COVER.test(v.coverPhoto)) {
    errors.coverPhoto = "ارفعي صورة أو اختاري واحدة من الصور";
  }

  // her channels: what the back of her card shows and the way a customer reaches her
  const email = txt("email").toLowerCase();
  const storedEmail = (salon.email ?? "").toLowerCase();
  if (email && email !== storedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "إيميل مش صحيح";
  // a channel she left alone is kept as the row holds it; only what she types is judged
  const website = cleanSite(txt("website"));
  const storedSite = cleanSite(salon.website ?? "");
  if (website && website !== storedSite && !/^([a-z0-9-]+\.)+[a-z]{2,}(\/.*)?$/i.test(website)) {
    errors.website = "اكتبي الموقع من غير https — مثال: mysalon.com";
  }
  const instagram = channel(txt("instagram"), salon.instagram, "instagram", /^[A-Za-z0-9._]{1,30}$/);
  if (instagram.bad) errors.instagram = "اسم حساب إنستجرام مش صحيح";
  const tiktok = channel(txt("tiktok"), salon.tiktok, "tiktok", /^[A-Za-z0-9._]{1,24}$/);
  if (tiktok.bad) errors.tiktok = "اسم حساب تيك توك مش صحيح";
  const xHandle = channel(txt("xHandle"), salon.xHandle, "x", /^[A-Za-z0-9_]{1,15}$/);
  if (xHandle.bad) errors.xHandle = "اسم حساب إكس مش صحيح";
  const facebook = channel(txt("facebook"), salon.facebook, "facebook", /^[A-Za-z0-9._-]{1,60}$/);
  if (facebook.bad) errors.facebook = "اسم صفحة فيسبوك مش صحيح";

  // her InstaPay link: the money moves on InstaPay, outside the app, so this is only a link
  // she publishes. Empty clears it; anything that is not an ipn.eg link is refused.
  const instapayRaw = txt("instapayUrl").trim();
  const storedInstapay = (salon.instapayUrl ?? "").trim();
  let instapayUrl: string | null = null;
  if (instapayRaw) {
    if (instapayRaw !== storedInstapay && !/^https?:\/\/(www\.)?ipn\.eg\/\S+$/i.test(instapayRaw)) {
      errors.instapayUrl = "لينك إنستا باي لازم يبدأ بـ https://ipn.eg/";
    } else {
      instapayUrl = instapayRaw;
    }
  }

  // a free stylist's page is the only one that draws a description and specialties,
  // so those two are only read from her form; a salon keeps whatever it has
  const individual = salon.type === "INDIVIDUAL";
  const picked = individual ? listField(fd, "specialties", 5) : [];
  // the English copy rides along from the same chips, so the two arrays stay in step
  const pickedEn = individual ? listField(fd, "specialtiesEn", 5) : [];

  if (Object.keys(errors).length) {
    // the inputs are uncontrolled: without this, a rejected save shows the form empty-handed
    // and everything she typed is gone. The posted values ride back with the errors.
    const keep: Record<string, string> = {};
    for (const [k, val] of fd.entries()) if (typeof val === "string") keep[k] = val;
    for (const k of ["intent", "coverPhoto", "specialties", "specialtiesEn"]) delete keep[k];
    return { errors, values: keep };
  }

  // the cover this save leaves behind: what she picked, or the one already there
  const nextCover = v.coverPhoto || salon.coverPhoto;
  const phone = v.phone ? asLocalPhone(v.phone) : null;
  // the WhatsApp number follows the phone unless she gave a different one
  const waLocal = whatsappInput ? asLocalPhone(whatsappInput) : phone;

  await db.salon.update({
    where: { id: salon.id },
    data: {
      name: v.name,
      nameEn: v.nameEn || null,
      // the letter on the card is the first letter of the name, so it follows a rename
      logoLetter: v.name.trim().slice(0, 1),
      tagline: v.tagline,
      taglineEn: v.taglineEn || null,
      address: v.address,
      addressEn: v.addressEn || null,
      phone,
      whatsapp: waLocal ? waLocal.replace(/^0/, "20") : salon.whatsapp,
      coverPhoto: nextCover,
      openUntil: v.openUntil || salon.openUntil,
      email: !email ? null : email === storedEmail ? salon.email : email,
      website: !website ? null : website === storedSite ? salon.website : website,
      instagram: instagram.value,
      tiktok: tiktok.value,
      xHandle: xHandle.value,
      facebook: facebook.value,
      instapayUrl,
      lat: Number.isFinite(Number(v.lat)) && v.lat ? Number(v.lat) : salon.lat,
      lng: Number.isFinite(Number(v.lng)) && v.lng ? Number(v.lng) : salon.lng,
      ...(individual
        ? {
            bio: bio || null,
            bioEn: bioEn || null,
            specialties: picked,
            specialtiesEn: picked.map((sp, i) => pickedEn[i] || sp),
          }
        : {}),
    },
  });

  // a cover she just uploaded is not published until an admin approves it: it is on her
  // record, and the queue is what keeps every public screen showing the old one
  if (nextCover && nextCover !== salon.coverPhoto && storedImage(nextCover)) {
    await queuePhotoReview({ targetType: "SALON_COVER", targetId: salon.id, salonId: salon.id, image: nextCover, submittedBy: salon.ownerId });
    revalidatePath("/admin/moderation");
  }

  revalidatePath("/owner/card");
  revalidatePath("/owner");
  revalidatePath("/search");
  revalidatePath("/map");
  revalidatePath(`/salon/${salon.slug}`);
  return { ok: true };
}

/**
 * The salon apologises for a confirmed appointment. Its reason is stored on the
 * booking, the customer is told in her own words, and a cancellation inside the
 * salon's late window is recorded as late so it can be seen later.
 */
export async function cancelBookingBySalon(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim() || "ظرف عند الصالون";
  const booking = await db.booking.findUnique({ where: { id }, include: { service: true } });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  if (booking.status !== "CONFIRMED" && booking.status !== "PENDING") redirect(`/owner?error=state&now=${booking.status}`);

  const rules = rulesFor(salon);
  const late = booking.startsAt.getTime() - Date.now() < rules.cancelLateMin * 60000;
  await db.booking.update({
    where: { id },
    data: {
      status: "CANCELLED",
      cancelReason: reason,
      cancelledBy: "SALON",
      cancelledAt: new Date(),
      cancelledLate: late,
    },
  });
  await cancelBookingReminders(id);

  await notify(booking.customerId, "BOOKING_CANCELLED_BY_SALON", {
    salon: salon.name,
    salonEn: salon.nameEn ?? salon.name,
    service: booking.service.name,
    serviceEn: booking.service.nameEn ?? booking.service.name,
    startsAt: booking.startsAt,
    tz: salon.timezone,
    reason,
    bookingId: booking.id,
  });

  revalidatePath("/owner");
  revalidatePath("/bookings");
  redirect(`/owner?done=cancelled${late ? "&late=1" : ""}`);
}

/** her week: seven rows, saved together, with the booking rules that belong to them */
export async function saveHours(formData: FormData) {
  const salon = await ownedSalon();
  const rows: { weekday: number; openMin: number; closeMin: number; closed: boolean }[] = [];
  for (let weekday = 0; weekday < 7; weekday++) {
    const closed = String(formData.get(`closed_${weekday}`) ?? "") === "on";
    const openMin = clockToMin(String(formData.get(`open_${weekday}`) ?? "")) ?? 600;
    const closeMin = clockToMin(String(formData.get(`close_${weekday}`) ?? "")) ?? 1320;
    if (!closed && closeMin <= openMin) redirect("/owner/hours?error=hours");
    rows.push({ weekday, openMin, closeMin, closed });
  }
  const num = (key: string, fallback: number, min: number, max: number) => {
    const v = Number(String(formData.get(key) ?? ""));
    return Number.isFinite(v) && v >= min && v <= max ? Math.round(v) : fallback;
  };
  for (const r of rows) {
    await db.salonHours.upsert({
      where: { salonId_weekday: { salonId: salon.id, weekday: r.weekday } },
      create: { salonId: salon.id, ...r },
      update: { openMin: r.openMin, closeMin: r.closeMin, closed: r.closed },
    });
  }
  await db.salon.update({
    where: { id: salon.id },
    data: {
      pendingTtlMin: num("pendingTtlMin", 720, 1, 10080),
      pendingCloseBeforeMin: num("pendingCloseBeforeMin", 120, 0, 10080),
      rescheduleWindowMin: num("rescheduleWindowMin", 120, 0, 10080),
      cancelLateMin: num("cancelLateMin", 1440, 0, 20160),
      // shop: how long an InstaPay order waits for its transfer before it closes itself,
      // and the stock level at which a product counts as running out
      orderPayTtlMin: num("orderPayTtlMin", 1440, 5, 10080),
      lowStockAt: num("lowStockAt", 3, 0, 1000),
    },
  });
  revalidatePath("/owner/hours");
  revalidatePath("/owner");
  redirect("/owner/hours?saved=1");
}

/** a day off, a holiday, or a week away: the slots for those days stop being offered */
export async function addTimeOff(formData: FormData) {
  const salon = await ownedSalon();
  const from = dayStart(String(formData.get("from") ?? ""), salon.timezone);
  const to = dayEnd(String(formData.get("to") ?? ""), salon.timezone);
  if (!from || !to || to.getTime() <= from.getTime()) redirect("/owner/hours?error=off");
  await db.salonTimeOff.create({
    data: { salonId: salon.id, startsAt: from, endsAt: to, reason: String(formData.get("reason") ?? "").trim() || null },
  });
  revalidatePath("/owner/hours");
  redirect("/owner/hours?saved=off");
}

export async function removeTimeOff(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id") ?? "");
  await db.salonTimeOff.deleteMany({ where: { id, salonId: salon.id } });
  revalidatePath("/owner/hours");
  redirect("/owner/hours?saved=off");
}

function dayStart(value: string, tz: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  return utcFromZoned(tz, Number(m[1]), Number(m[2]), Number(m[3]), 0, 0);
}

function dayEnd(value: string, tz: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  return utcFromZoned(tz, Number(m[1]), Number(m[2]), Number(m[3]), 23, 59);
}
