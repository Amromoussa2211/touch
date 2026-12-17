import { NextResponse } from "next/server";
import { currentUser } from "@/lib/session";
import { runDispatch } from "@/lib/dispatch";
import { take } from "@/lib/rate-limit";

/**
 * The second clock, for when no scheduler is reaching us: any signed-in screen
 * can nudge the dispatcher. It carries no secret, so it is worth nothing to an
 * attacker beyond the dispatch itself, and it is throttled to one real run every
 * two minutes across the whole deployment. The claim in runDispatch is what keeps
 * this and the cron from ever double-sending.
 */
export const dynamic = "force-dynamic";

export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const gate = await take("dispatch:tick", 1, 2 * 60 * 1000);
  if (!gate.ok) return NextResponse.json({ skipped: "throttled", retryAfterSec: gate.retryAfterSec });
  try {
    return NextResponse.json(await runDispatch());
  } catch (e) {
    console.error("[tick]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "dispatch failed" }, { status: 500 });
  }
}
