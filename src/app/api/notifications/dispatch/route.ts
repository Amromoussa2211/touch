import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { pushConfigured, pushNotifications } from "@/lib/push";

/**
 * The only clock in the notification system: reminders are written when a booking
 * is confirmed and wait for their own moment, and this endpoint sends the ones
 * whose moment has come. Everything else is pushed the instant it happens.
 *
 * It is not public. It answers only with the shared secret in NOTIFICATIONS_DISPATCH_SECRET,
 * either as a bearer token or as ?key=. With no secret configured it refuses to
 * run at all rather than become an open door.
 *
 * Trigger it from whatever scheduler the deployment has: a Vercel cron, a Supabase
 * pg_cron job that calls this URL, or any external scheduler. Every five minutes
 * is plenty; a minute is harmless.
 */

export const dynamic = "force-dynamic";

async function handle(req: Request) {
  const secret = process.env.NOTIFICATIONS_DISPATCH_SECRET ?? "";
  if (!secret) {
    return NextResponse.json({ error: "dispatch is not configured" }, { status: 503 });
  }
  const url = new URL(req.url);
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "") || (url.searchParams.get("key") ?? "");
  if (given !== secret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!pushConfigured()) {
    return NextResponse.json({ error: "push keys are not set" }, { status: 503 });
  }

  const now = new Date();
  const due = await db.notification.findMany({
    where: { scheduledFor: { lte: now }, pushedAt: null, readAt: null },
    orderBy: { scheduledFor: "asc" },
    take: 100,
    select: { id: true, userId: true, title: true, body: true, href: true, icon: true },
  });

  const result = await pushNotifications(due);
  return NextResponse.json({ due: due.length, ...result });
}

export async function GET(req: Request) {
  return handle(req);
}

export async function POST(req: Request) {
  return handle(req);
}
