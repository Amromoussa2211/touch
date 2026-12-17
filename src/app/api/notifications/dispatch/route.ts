import { NextResponse } from "next/server";
import { runDispatch } from "@/lib/dispatch";

/**
 * The dispatcher's door for a scheduler: Vercel Cron, an external cron, or
 * anything else that can make an HTTPS request on a timer.
 *
 * It is not public. It answers only with the shared secret, either as a bearer
 * token or as ?key=. Vercel sends CRON_SECRET as a bearer token automatically,
 * so both names are accepted, and with neither configured it refuses to run at
 * all rather than become an open door.
 *
 * Safe to call as often as anything likes: every notification row is claimed
 * before it is sent, so a second caller in the same second sends nothing twice.
 */

export const dynamic = "force-dynamic";

function authorized(req: Request): boolean {
  const url = new URL(req.url);
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "") || (url.searchParams.get("key") ?? "");
  if (!given) return false;
  const secrets = [process.env.CRON_SECRET, process.env.NOTIFICATIONS_DISPATCH_SECRET].filter((s): s is string => Boolean(s && s.length));
  if (!secrets.length) return false;
  return secrets.some((s) => s === given);
}

async function handle(req: Request) {
  if (!authorized(req)) {
    const configured = Boolean(process.env.CRON_SECRET || process.env.NOTIFICATIONS_DISPATCH_SECRET);
    return NextResponse.json({ error: configured ? "unauthorized" : "dispatch is not configured" }, { status: configured ? 401 : 503 });
  }
  try {
    const result = await runDispatch();
    return NextResponse.json(result);
  } catch (e) {
    console.error("[dispatch]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "dispatch failed" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return handle(req);
}

export async function POST(req: Request) {
  return handle(req);
}
