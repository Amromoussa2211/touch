"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { commissionForPayment, commissionRateFor, CONFIG } from "./config";

async function ownedSalon() {
  const user = await currentUser();
  if (!user) redirect("/login");
  const salon = await db.salon.findUnique({ where: { ownerId: user.id } });
  if (!salon) redirect("/");
  return salon;
}

export async function confirmBooking(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const booking = await db.booking.findUnique({ where: { id } });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  await db.booking.update({ where: { id }, data: { status: "CONFIRMED" } });
  revalidatePath("/owner");
  revalidatePath("/bookings");
  redirect("/owner?done=confirmed");
}

export async function declineBooking(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const booking = await db.booking.findUnique({ where: { id } });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  await db.booking.update({ where: { id }, data: { status: "DECLINED" } });
  revalidatePath("/owner");
  revalidatePath("/bookings");
  redirect("/owner?done=declined");
}

/** the customer showed up; the visit is done even if the payment is recorded later */
export async function markAttended(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const booking = await db.booking.findUnique({ where: { id } });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  // attendance is only meaningful once the appointment time has passed
  if (booking.startsAt.getTime() > Date.now()) redirect("/owner?error=early");
  await db.booking.update({ where: { id }, data: { status: "COMPLETED" } });
  revalidatePath("/owner");
  revalidatePath("/bookings");
  redirect("/owner?done=attended");
}

export async function markNoShow(formData: FormData) {
  const salon = await ownedSalon();
  const id = String(formData.get("id"));
  const booking = await db.booking.findUnique({ where: { id } });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");
  if (booking.startsAt.getTime() > Date.now()) redirect("/owner?error=early");
  await db.booking.update({ where: { id }, data: { status: "NO_SHOW" } });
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

  const existing = await db.payment.findUnique({ where: { bookingId: id } });
  if (!existing) {
    await db.payment.create({
      data: { bookingId: id, amount: booking.price, method, receiptSent: receipt },
    });
    await db.booking.update({
      where: { id },
      data: { status: "COMPLETED", paymentMethod: method, paidAt: new Date() },
    });
    // loyalty: one stamp per visit
    const card = await db.loyaltyCard.findUnique({
      where: { salonId_customerId: { salonId: salon.id, customerId: booking.customerId } },
    });
    if (card) {
      // a full card stops at the limit and waits for the reward to be spent; it never counts past it
      const next = Math.min(card.stamps + 1, card.total);
      await db.loyaltyCard.update({
        where: { id: card.id },
        data: { stamps: next, lastStampAt: new Date() },
      });
    } else {
      await db.loyaltyCard.create({
        data: {
          salonId: salon.id,
          customerId: booking.customerId,
          stamps: 1,
          total: CONFIG.loyaltyStampsRequired,
          lastStampAt: new Date(),
        },
      });
    }
    // commission is its own ledger line, and only card payments carry it — never merged onto the booking price
    const commission = commissionForPayment(booking.price, salon.type, method);
    if (commission > 0) {
      await db.ledgerEntry.create({
        data: {
          salonId: salon.id,
          kind: "COMMISSION",
          amount: commission,
          bookingId: booking.id,
          description: `عمولة ${Math.round(commissionRateFor(salon.type) * 100)}% (كارت) · حجز ${booking.service.name}`,
          occurredAt: new Date(),
        },
      });
    }
  }

  revalidatePath("/owner");
  revalidatePath("/owner/customers");
  redirect(`/owner/customers/${booking.customerId}?paid=1`);
}

export async function saveNote(formData: FormData) {
  const salon = await ownedSalon();
  const customerId = String(formData.get("customerId"));
  const text = String(formData.get("text") ?? "").trim();
  if (!text) redirect(`/owner/customers/${customerId}`);
  await db.customerNote.upsert({
    where: { salonId_customerId: { salonId: salon.id, customerId } },
    create: { salonId: salon.id, customerId, text },
    update: { text },
  });
  revalidatePath(`/owner/customers/${customerId}`);
  redirect(`/owner/customers/${customerId}?saved=1`);
}

/** manual booking added by the salon (walk-in / phone call) */
export async function addManualBooking(formData: FormData) {
  const salon = await ownedSalon();
  const serviceId = String(formData.get("serviceId"));
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").replace(/\D/g, "");
  const iso = String(formData.get("startsAt") ?? "");
  const service = await db.service.findFirst({ where: { id: serviceId, salonId: salon.id } });
  if (!service || name.length < 2 || Number.isNaN(new Date(iso).getTime())) redirect("/owner");

  const customer =
    (await db.user.findUnique({ where: { phone } })) ??
    (await db.user.create({ data: { phone: phone || `010${Date.now().toString().slice(-8)}`, name, role: "CUSTOMER" } }));

  await db.booking.create({
    data: {
      salonId: salon.id,
      customerId: customer.id,
      serviceId,
      startsAt: new Date(iso),
      durationMin: service.durationMin,
      price: service.price,
      status: "CONFIRMED",
      source: "salon",
      whatsappText: "",
    },
  });
  revalidatePath("/owner");
  redirect("/owner?done=added");
}
