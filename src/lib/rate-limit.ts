import { headers } from "next/headers";
import { db } from "./db";

/**
 * A fixed-window counter, one row per key, kept in the database because the app
 * runs as many short-lived serverless instances and an in-memory counter would
 * be a different counter on every request.
 *
 * It is deliberately small: enough that a script cannot hammer sign-in or spin
 * bookings, and simple enough that a failure here can never take a screen down.
 */
export type LimitResult = { ok: boolean; count: number; limit: number; retryAfterSec: number };

export async function take(key: string, limit: number, windowMs: number): Promise<LimitResult> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - windowMs);
  try {
    const rows = await db.$queryRaw<{ count: number; windowStart: Date }[]>`
      INSERT INTO "RateLimit" ("key", "count", "windowStart")
      VALUES (${key}, 1, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."windowStart" < ${cutoff} THEN 1 ELSE "RateLimit"."count" + 1 END,
        "windowStart" = CASE WHEN "RateLimit"."windowStart" < ${cutoff} THEN ${now} ELSE "RateLimit"."windowStart" END
      RETURNING "count", "windowStart"
    `;
    const row = rows[0];
    const count = Number(row?.count ?? 1);
    const started = row?.windowStart ? new Date(row.windowStart).getTime() : now.getTime();
    const retryAfterSec = Math.max(1, Math.ceil((started + windowMs - now.getTime()) / 1000));
    return { ok: count <= limit, count, limit, retryAfterSec };
  } catch (e) {
    // a limiter that cannot reach its table must not take the app down with it
    console.error("[rate-limit]", e instanceof Error ? e.message : e);
    return { ok: true, count: 0, limit, retryAfterSec: 0 };
  }
}

/** the caller's address, as the platform in front of the app reports it */
export async function clientIp(): Promise<string> {
  try {
    const h = await headers();
    const fwd = (h.get("x-forwarded-for") ?? "").split(",")[0].trim();
    return fwd || h.get("x-real-ip") || "unknown";
  } catch {
    return "unknown";
  }
}

/** a stable identifier for the caller, for a limit that is not about one person */
export async function ipKey(prefix: string): Promise<string> {
  return `${prefix}:${await clientIp()}`;
}
