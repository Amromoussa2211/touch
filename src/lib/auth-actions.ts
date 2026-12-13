"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "./db";
import { isStoredImage } from "./storage";
import { setSession, clearSession, homeFor } from "./session";
import { CONFIG } from "./config";
import { randomInt } from "node:crypto";

const PENDING = "touch_pending_phone";

function normalize(input: string): string {
  const digits = input.replace(/[^\d]/g, "");
  if (digits.startsWith("20")) return "0" + digits.slice(2);
  if (digits.startsWith("1") && digits.length === 10) return "0" + digits;
  return digits;
}

export async function requestOtp(formData: FormData) {
  const phone = normalize(String(formData.get("phone") ?? ""));
  if (phone.length !== 11 || !phone.startsWith("01")) {
    redirect("/login?error=phone");
  }
  // a new login starts from nobody: an abandoned or failed attempt must never
  // leave the previous person signed in under the next one's phone number
  await clearSession();
  const jar = await cookies();
  jar.set(PENDING, phone, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });

  // how many codes this phone asked for in the last window
  const windowStart = new Date(Date.now() - CONFIG.otpSendWindowMinutes * 60000);
  const recent = await db.otpCode.count({ where: { phone, createdAt: { gte: windowStart } } });
  if (recent >= CONFIG.otpMaxSends) {
    if (!CONFIG.demoOtpBanner) redirect("/login?error=rate");
    // demo mode: the code is shown on screen anyway, so a repeated tap must not dead-end the demo.
    // If a live code is still there, reuse it; otherwise mint a fresh one below.
    const live = await db.otpCode.findFirst({
      where: { phone, consumed: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (live) redirect("/login/otp");
  }

  // a fresh random code per request, bound to this phone, short lived
  const digits = String(randomInt(0, 10 ** CONFIG.otpLength)).padStart(CONFIG.otpLength, "0");
  await db.otpCode.create({
    data: {
      phone,
      code: digits,
      expiresAt: new Date(Date.now() + CONFIG.otpLifetimeMinutes * 60000),
    },
  });
  // no provider yet: a real deployment hands `digits` to the WhatsApp sender here
  redirect("/login/otp");
}

export async function verifyOtp(formData: FormData) {
  const jar = await cookies();
  const phone = jar.get(PENDING)?.value;
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  if (!phone) redirect("/login");
  if (code.length !== CONFIG.otpLength) redirect("/login/otp?error=code");

  const otp = await db.otpCode.findFirst({
    where: { phone, consumed: false, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) redirect("/login/otp?error=code");

  // wrong guesses are counted on the code itself, so it dies after N tries
  if (otp.attempts >= CONFIG.otpMaxAttempts) {
    await db.otpCode.update({ where: { id: otp.id }, data: { consumed: true } });
    redirect("/login/otp?error=code");
  }
  if (otp.code !== code) {
    await db.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    redirect("/login/otp?error=code");
  }
  await db.otpCode.update({ where: { id: otp.id }, data: { consumed: true } });

  const existing = await db.user.findUnique({ where: { phone } });
  if (existing) {
    await setSession({ userId: existing.id, role: existing.role, name: existing.name, phone: existing.phone });
    jar.delete(PENDING);
    redirect(homeFor(existing.role));
  }
  redirect("/login/name");
}

export async function completeSignup(formData: FormData) {
  const jar = await cookies();
  const phone = jar.get(PENDING)?.value;
  if (!phone) redirect("/login");
  const name = String(formData.get("name") ?? "").trim();
  const district = String(formData.get("district") ?? "المعادي");
  const avatarUrl = String(formData.get("avatarUrl") ?? "").trim();
  if (name.length < 3) redirect("/login/name?error=name");

  const user = await db.user.create({
    data: { phone, name, district, role: "CUSTOMER", avatarUrl: isStoredImage(avatarUrl) ? avatarUrl : null },
  });
  await setSession({ userId: user.id, role: user.role, name: user.name, phone: user.phone });
  jar.delete(PENDING);
  redirect("/notifications");
}

export async function logout() {
  await clearSession();
  redirect("/welcome");
}
