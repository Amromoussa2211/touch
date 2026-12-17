import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import type { Role } from "@prisma/client";
import { sessionSecret } from "./session-secret";

const COOKIE = "touch_session";

/** the type she picked on the phone screen: the number keeps it, so signup reads it here */
export const SIGNUP_TYPE_COOKIE = "touch_signup_type";
export type Session = { userId: string; role: Role; name: string; phone: string };

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

function encode(s: Session): string {
  const payload = Buffer.from(JSON.stringify(s)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decode(token: string): Session | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (expected.length !== sig.length) return null;
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()) as Session;
  } catch {
    return null;
  }
}

export async function setSession(s: Session) {
  const jar = await cookies();
  jar.set(COOKIE, encode(s), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  return decode(token);
}

/** full user row for the signed-in person, or null */
export async function currentUser() {
  const s = await getSession();
  if (!s) return null;
  const u = await db.user.findUnique({ where: { id: s.userId }, include: { salon: true } });
  // a deactivated account loses the session with it: every guarded screen sends her to /welcome
  if (!u || !u.isActive || u.deletedAt) return null;
  return u;
}

/** the signed-in owner, or a redirect: a stale or signed-out session must land on
 *  /welcome instead of throwing on a null user deeper in the page, and a signed-in
 *  person who is not a salon owner (an admin, a customer) goes to her own home */
export async function requireOwner() {
  const u = await currentUser();
  if (!u) redirect("/welcome");
  if (u.role !== "SALON_OWNER") redirect(homeFor(u.role));
  return u;
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new Error("UNAUTHENTICATED");
  return u;
}

export function homeFor(role: Role): string {
  return role === "SUPER_ADMIN" ? "/admin" : role === "SALON_OWNER" ? "/owner" : "/";
}
