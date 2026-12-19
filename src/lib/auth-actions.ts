"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "./db";
import { isStoredImage } from "./storage";
import { recordConsent } from "./consent";
import { setSession, clearSession, currentUser, homeFor, SIGNUP_TYPE_COOKIE } from "./session";
import { CONFIG } from "./config";
import { randomInt } from "node:crypto";
import { normalizePhone } from "./phone";
import { COUNTRY_COOKIE } from "./country-pref";
import { DISTRICT_NAMES } from "./districts";
import { ipKey, take } from "./rate-limit";

const PENDING = "touch_pending_phone";

export async function requestOtp(formData: FormData) {
  const country = String(formData.get("country") ?? "EG");
  const phone = normalizePhone(String(formData.get("phone") ?? ""), country);
  if (!phone) {
    redirect("/login?error=phone");
  }
  // the same address asking for codes over and over is not a person logging in
  const addressLimit = await take(await ipKey("otp:send"), CONFIG.otpIpSends, 60 * 60 * 1000);
  if (!addressLimit.ok) redirect("/login?error=rate");
  // the session is not touched here. A signed-in customer adding a second number as a
  // stylist used to be signed out the moment she asked for the code, before the new number
  // was proved: the session is replaced at verifyOtp/completeSignup instead, and an
  // abandoned attempt leaves her on her own account
  const jar = await cookies();
  jar.set(PENDING, phone, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });
  // the market they signed in from, so the next screen does not default back to Egypt
  jar.set(COUNTRY_COOKIE, country, { httpOnly: false, sameSite: "lax", path: "/", maxAge: 31536000 });
  // the type is asked once, on this screen, and it belongs to the number from here on:
  // customer, a freelance stylist, or a salon that applies for its own page
  const picked = String(formData.get("type") ?? "");
  const signupType = picked === "stylist" ? "stylist" : picked === "salon" ? "salon" : "customer";
  // it lives as long as the application takes to fill in, not just as long as the code
  jar.set(SIGNUP_TYPE_COOKIE, signupType, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });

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
  // guessing is counted per address as well as per code, so a fresh code does not reset the tries
  const guessLimit = await take(await ipKey("otp:verify"), CONFIG.otpIpVerifies, 10 * 60 * 1000);
  if (!guessLimit.ok) redirect("/login/otp?error=rate");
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
    // deleted by the person herself, or deactivated by an admin: no session either way
    if (existing.deletedAt) {
      jar.delete(PENDING);
      redirect("/login?error=deleted");
    }
    if (!existing.isActive) {
      jar.delete(PENDING);
      redirect("/login?error=blocked");
    }
    await setSession({ userId: existing.id, role: existing.role, name: existing.name, phone: existing.phone });
    jar.delete(PENDING);
    redirect(homeFor(existing.role));
  }
  redirect("/login/name");
}

export async function completeSignup(formData: FormData) {
  // her own profile posts here with intent=edit-profile: the edit writes the same three
  // fields signup writes, so the deployment does not gain a server action for it
  if (String(formData.get("intent") ?? "") === "edit-profile") return saveCustomerProfile(formData);
  const jar = await cookies();
  const phone = jar.get(PENDING)?.value;
  if (!phone) redirect("/login");
  const name = String(formData.get("name") ?? "").trim();
  const district = String(formData.get("district") ?? "المعادي");
  const avatarUrl = String(formData.get("avatarUrl") ?? "").trim();
  if (name.length < 3) redirect("/login/name?error=name");

  // the pick from the phone screen decides the role this account is created with: a
  // stylist account starts as SALON_OWNER and finishes her application next, a customer
  // account starts as CUSTOMER and can never apply as a stylist with this number
  const picked = jar.get(SIGNUP_TYPE_COOKIE)?.value ?? "customer";
  const provider = picked === "stylist" || picked === "salon";
  const user = await db.user.create({
    data: { phone, name, district, role: provider ? "SALON_OWNER" : "CUSTOMER", avatarUrl: isStoredImage(avatarUrl) ? avatarUrl : null },
  });
  // the signup screen says "أوافق على الشروط والأحكام وسياسة الخصوصية" before the number is
  // entered, so the account that screen creates carries that acceptance with its version
  await recordConsent(user.id);
  await setSession({ userId: user.id, role: user.role, name: user.name, phone: user.phone });
  jar.delete(PENDING);
  // the type stays: the join screen is the next page and it is the only thing that knows
  // whether this account is a salon or a freelance stylist. It is cleared once the
  // application is saved, so it never outlives the signup it belongs to.
  redirect(picked === "salon" ? "/join/salon" : provider ? "/join/stylist" : "/");
}

export async function logout() {
  await clearSession();
  redirect("/welcome");
}

/**
 * Her own profile: her name, her photo and her area, the three things signup already
 * told her she can change from her account.
 *
 * Her phone is not here on purpose: it is the login, so changing it is the admin's job.
 * Everything this needs is already imported by this module. Errors come back as a code
 * on the same screen, the way the other form flows in this app report theirs.
 */
async function saveCustomerProfile(fd: FormData): Promise<never> {
  const user = await currentUser();
  if (!user) redirect("/login");

  const name = String(fd.get("name") ?? "").trim();
  const district = String(fd.get("district") ?? "").trim();
  const avatarUrl = String(fd.get("avatarUrl") ?? "").trim();

  // the same rule signup uses, so a name that was accepted then is accepted now
  if (name.length < 3) redirect("/account?edit=1&error=name");
  // only the areas the screen offers, or the one she already has
  if (district && district !== user.district && !DISTRICT_NAMES.includes(district)) redirect("/account?edit=1&error=area");

  await db.user.update({
    where: { id: user.id },
    data: {
      name,
      district: district || user.district,
      // a photo has to be one this app stored; empty means the letter avatar
      avatarUrl: isStoredImage(avatarUrl) ? avatarUrl : null,
    },
  });
  redirect("/account?edit=1&saved=1");
}
