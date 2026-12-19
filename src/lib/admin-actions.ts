"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { notifySalonOwner } from "./notifications";
import { egp } from "./money";
import { periodLabel, writeLedger } from "./money-ledger";
import { getMoney, monthlyPriceFor, trialPeriodFor } from "./money-settings";
import { utcFromZoned } from "./format";
import { audit } from "./audit";
import { nextMonthStartIn } from "./format";

async function requireAdmin() {
  const user = await currentUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");
  return user;
}

/** ops: the salon paid its monthly subscription outside the app (wallet / card / cash) */
export async function markInvoicePaid(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const method = String(formData.get("method") ?? "فودافون كاش");
  // the same action is used from the invoice list and from the subscription list, so it
  // returns the reader to the screen she pressed it on
  const back = String(formData.get("next") ?? "") === "subscriptions" ? "/admin/subscriptions?done=paid" : "/admin/invoices?done=paid";
  const inv = await db.invoice.findUnique({ where: { id } });
  if (!inv || inv.status !== "PENDING") redirect(back);

  const late = inv.dueDate.getTime() < Date.now() - 7 * 86400000;
  await db.invoice.update({
    where: { id },
    data: { status: late ? "PAID_LATE" : "PAID", paidAt: new Date(), method },
  });
  await db.ledgerEntry.create({
    data: {
      salonId: inv.salonId,
      kind: "SUBSCRIPTION",
      amount: inv.amount,
      invoiceId: inv.id,
      description: `اشتراك ${inv.period} · ${inv.number}`,
      occurredAt: new Date(),
    },
  });
  await db.salonSubscription.update({
    where: { salonId: inv.salonId },
    // the next billing period starts on the 1st of next month in Cairo, whatever the server's clock says
    data: { status: "ACTIVE", renewsAt: nextMonthStartIn("Africa/Cairo") },
  });
  await db.salon.update({ where: { id: inv.salonId }, data: { hiddenFromSearch: false } });

  // the salon is told its subscription is settled; the admin did this herself
  await notifySalonOwner(inv.salonId, "INVOICE_PAID", { period: inv.period, amount: inv.amount });
  await audit({ action: "INVOICE_PAID", targetType: "Invoice", targetId: inv.id, detail: `${inv.number} · ${inv.amount / 100} EGP · ${method}`, actor: admin });

  revalidatePath("/admin");
  revalidatePath("/admin/invoices");
  revalidatePath("/admin/subscriptions");
  redirect(back);
}

/**
 * admin: an approved salon with no subscription row starts its trial here.
 *
 * Approval is supposed to create the row, and every path that approves does. This is the
 * door for the ones that got in before that rule: a salon imported with the directory, or
 * created by a script. It only ever adds a missing row, so pressing it twice changes nothing.
 */
export async function startSalonTrial(formData: FormData) {
  await requireAdmin();
  const salonId = String(formData.get("salonId") ?? "");
  const salon = await db.salon.findUnique({ where: { id: salonId }, select: { id: true, name: true, type: true, status: true } });
  if (!salon || salon.status !== "APPROVED") redirect("/admin/subscriptions");

  const existing = await db.salonSubscription.findUnique({ where: { salonId } });
  if (!existing) {
    const money = await getMoney();
    const trial = trialPeriodFor(money);
    await db.salonSubscription.create({
      data: {
        salonId,
        price: monthlyPriceFor(money, salon.type),
        status: "ACTIVE",
        startedAt: trial.startedAt,
        renewsAt: trial.renewsAt,
      },
    });
    await audit({ action: "SUBSCRIPTION_TRIAL_STARTED", targetType: "Salon", targetId: salonId, detail: salon.name });
  }
  revalidatePath("/admin/subscriptions");
  revalidatePath("/admin/salons");
  revalidatePath("/admin");
  redirect("/admin/subscriptions?done=trial");
}

/**
 * ops: the platform transferred money to a salon, and records it here.
 *
 * Nothing is moved by this action: it records that a transfer happened, for which
 * month, by which method and with which reference, writes the ledger line, tells the
 * salon, and leaves a receipt the salon can open.
 */
export async function recordSalonTransfer(formData: FormData) {
  const admin = await requireAdmin();
  const salonId = String(formData.get("salonId") ?? "");
  const period = String(formData.get("period") ?? "");
  const amount = egp(Number(String(formData.get("amount") ?? "0").replace(/[^\d.]/g, "")) || 0);
  const method = String(formData.get("method") ?? "").trim() || "فودافون كاش";
  const reference = String(formData.get("reference") ?? "").trim() || null;
  const note = String(formData.get("note") ?? "").trim() || null;
  const salon = await db.salon.findUnique({ where: { id: salonId }, select: { id: true, name: true } });
  if (!salon || !/^\d{4}-\d{2}$/.test(period) || amount <= 0) redirect(`/admin/money?period=${period || ""}&error=transfer`);

  const transfer = await db.$transaction(async (tx) => {
    const created = await tx.salonTransfer.create({
      data: { salonId, period, amount, method, reference, note, recordedBy: admin.id },
    });
    await writeLedger(tx, [
      {
        salonId,
        kind: "TRANSFER",
        amount,
        transferId: created.id,
        description: `تحويل للصالون · ${period} · ${method}${reference ? ` · ${reference}` : ""}`,
      },
    ]);
    return created;
  });

  await notifySalonOwner(salonId, "TRANSFER_RECORDED", { amount, period: periodLabel(period), method, reference });
  await audit({ action: "TRANSFER_RECORDED", targetType: "Salon", targetId: salonId, detail: `${period} · ${amount / 100} EGP · ${method}`, actor: admin });

  revalidatePath("/admin/money");
  revalidatePath("/owner/statement");
  redirect(`/admin/money?period=${period}&done=transfer&t=${transfer.id}`);
}

/**
 * ops: a salon paid outside the app, so its period is extended by hand.
 *
 * The renewal date is what every screen reads: the owner's card, the admin list and
 * the money. Setting it here is how a payment that arrived on Vodafone Cash becomes a
 * new period, and it is also what makes the week-before reminder land on the right day.
 */
export async function setSubscriptionRenewal(formData: FormData) {
  await requireAdmin();
  const salonId = String(formData.get("salonId") ?? "");
  const day = String(formData.get("renewsAt") ?? "");
  const price = Number(String(formData.get("price") ?? "").replace(/[^\d.]/g, ""));
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!salonId || !m) redirect(`/admin/salons/${salonId}`);
  const renewsAt = utcFromZoned("Africa/Cairo", Number(m[1]), Number(m[2]), Number(m[3]), 0, 0);
  await db.salonSubscription.updateMany({
    where: { salonId },
    data: { renewsAt, status: "ACTIVE", ...(Number.isFinite(price) && price > 0 ? { price: egp(price) } : {}) },
  });
  await audit({ action: "SUBSCRIPTION_RENEWAL", targetType: "Salon", targetId: salonId, detail: `renewsAt ${renewsAt.toISOString().slice(0, 10)}` });
  revalidatePath(`/admin/salons/${salonId}`);
  revalidatePath("/owner/subscription");
  revalidatePath("/admin/money");
  redirect(`/admin/salons/${salonId}?done=renewal`);
}

/** ops: pause a salon. It disappears from search and cannot take new bookings. */
export async function setSalonSuspended(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const suspend = String(formData.get("suspend")) === "1";
  const salon = await db.salon.findUnique({ where: { id } });
  if (!salon) redirect("/admin/salons");

  await db.salon.update({ where: { id }, data: { isSuspended: suspend, hiddenFromSearch: suspend } });
  await audit({ action: suspend ? "SALON_SUSPENDED" : "SALON_RESUMED", targetType: "Salon", targetId: id, detail: salon.name });
  // a salon added from the admin CRUD has no subscription row yet: updateMany keeps this a no-op
  // instead of throwing (a thrown action is what makes the button look dead on the phone)
  await db.salonSubscription.updateMany({
    where: { salonId: id },
    data: { status: suspend ? "SUSPENDED" : "ACTIVE" },
  });
  revalidatePath("/admin/salons");
  revalidatePath("/admin");
  revalidatePath("/search");
  revalidatePath("/admin");
  redirect(`/admin/salons?done=${suspend ? "suspended" : "resumed"}`);
}

export async function toggleSalonVisibility(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const salon = await db.salon.findUnique({ where: { id } });
  if (!salon) redirect("/admin/salons");
  await db.salon.update({ where: { id }, data: { hiddenFromSearch: !salon.hiddenFromSearch } });
  await audit({ action: "SALON_VISIBILITY", targetType: "Salon", targetId: id, detail: salon.hiddenFromSearch ? "hidden" : "visible" });
  revalidatePath("/admin/salons");
  revalidatePath("/admin");
  revalidatePath("/search");
  redirect("/admin/salons");
}
