"use server";

/**
 * The account itself: exporting it, deleting it, changing its number, and the legal
 * text it agreed to.
 *
 * Deleting is a soft delete on purpose: the person stops being able to sign in, but the
 * bookings and the money stay in the salon's records. Nothing here wipes a record.
 */

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser, clearSession } from "./session";
import { notify, notifyAdmins } from "./notifications";
import { LEGAL_VERSION } from "./legal";
import { audit } from "./audit";
import { toAsciiDigits } from "./phone";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** digits only, with the country code kept when it was written */
function cleanPhone(raw: string): string {
  // Arabic-Indic and Persian digits first: \d is ASCII only, so a number typed on an
  // Arabic keyboard would have been cleaned down to nothing
  return toAsciiDigits(raw).replace(/[^\d+]/g, "").replace(/^\+/, "");
}

/** the person deletes her own account: the row stays, the sign-in stops, the records stay */
export async function deleteMyAccount(fd: FormData) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const reason = txt(fd, "reason") || null;

  await db.user.update({
    where: { id: user.id },
    data: { deletedAt: new Date(), isActive: false },
  });
  // a page she owns leaves the search: a deleted owner must not keep taking bookings
  if (user.role === "SALON_OWNER") {
    await db.salon.updateMany({ where: { ownerId: user.id }, data: { hiddenFromSearch: true } });
  }
  await notifyAdmins("ACCOUNT_DELETED", { name: user.name, phone: user.phone, role: user.role, reason });
  await audit({ action: "ACCOUNT_DELETED", targetType: "User", targetId: user.id, detail: reason ?? "", actor: user });
  await clearSession();
  revalidatePath("/");
  redirect("/?deleted=1");
}

/** a request to change the login number: the platform approves it by hand for now */
export async function requestPhoneChange(fd: FormData) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const newPhone = cleanPhone(txt(fd, "newPhone"));
  if (newPhone.length < 10 || newPhone.length > 15) redirect("/account?error=phone");
  if (newPhone === user.phone) redirect("/account?error=phonesame");

  const taken = await db.user.findUnique({ where: { phone: newPhone }, select: { id: true } });
  if (taken) redirect("/account?error=phonetaken");

  // one open request at a time: a second one replaces the first, never stacks
  await db.phoneChangeRequest.updateMany({
    where: { userId: user.id, status: "PENDING" },
    data: { status: "REJECTED", note: "اتطلب رقم جديد", decidedAt: new Date() },
  });
  await db.phoneChangeRequest.create({
    data: { userId: user.id, currentPhone: user.phone, newPhone, note: txt(fd, "note") || null },
  });
  await notifyAdmins("PHONE_CHANGE_REQUEST", { name: user.name, phone: user.phone, newPhone });
  revalidatePath("/account");
  revalidatePath("/admin/users");
  redirect("/account?phone=requested");
}

/** the platform approves a number change: the login moves, the records do not */
export async function approvePhoneChange(fd: FormData) {
  const admin = await currentUser();
  if (!admin || admin.role !== "SUPER_ADMIN") redirect("/welcome");
  const id = txt(fd, "id");
  const req = await db.phoneChangeRequest.findUnique({ where: { id }, include: { user: { select: { id: true, name: true, phone: true } } } });
  if (!req || req.status !== "PENDING") redirect("/admin/users");
  const taken = await db.user.findUnique({ where: { phone: req.newPhone }, select: { id: true } });
  if (taken && taken.id !== req.userId) redirect("/admin/users?error=phonetaken");

  await db.$transaction([
    db.user.update({ where: { id: req.userId }, data: { phone: req.newPhone } }),
    db.phoneChangeRequest.update({ where: { id }, data: { status: "APPROVED", decidedAt: new Date(), decidedBy: admin.id } }),
  ]);
  await notify(req.userId, "PHONE_CHANGED", { phone: req.newPhone });
  await audit({ action: "PHONE_CHANGED", targetType: "User", targetId: req.userId, detail: `${req.currentPhone} → ${req.newPhone}`, actor: admin });
  revalidatePath("/admin/users");
  revalidatePath("/account");
  redirect("/admin/users?done=phone");
}

export async function rejectPhoneChange(fd: FormData) {
  const admin = await currentUser();
  if (!admin || admin.role !== "SUPER_ADMIN") redirect("/welcome");
  const id = txt(fd, "id");
  const note = txt(fd, "note") || null;
  const req = await db.phoneChangeRequest.findUnique({ where: { id } });
  if (!req || req.status !== "PENDING") redirect("/admin/users");

  await db.phoneChangeRequest.update({ where: { id }, data: { status: "REJECTED", decidedAt: new Date(), decidedBy: admin.id, note } });
  await notify(req.userId, "PHONE_CHANGE_REJECTED", { note: note ?? "" });
  await audit({ action: "PHONE_CHANGE_REJECTED", targetType: "User", targetId: req.userId, detail: note ?? "", actor: admin });
  revalidatePath("/admin/users");
  redirect("/admin/users?done=phoneno");
}

/** the account agreed to a legal text, at a version. One row per version, ever. */
export async function acceptLegal(fd: FormData) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const kind = txt(fd, "kind") === "PRIVACY" ? "PRIVACY" : "TERMS";
  const back = kind === "PRIVACY" ? "/privacy" : "/terms";
  try {
    await db.consent.create({ data: { userId: user.id, kind, version: LEGAL_VERSION } });
  } catch {
    // already accepted this version: the record stands, the button is just pressed twice
  }
  revalidatePath(back);
  revalidatePath("/account");
  redirect(`${back}?accepted=1`);
}
