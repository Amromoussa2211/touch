import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Where the error screens send what happened. Public on purpose: the screen that broke may
 * belong to nobody signed in yet.
 *
 * It is also the one public write in the app, so it is bounded on both sides. A body over
 * 4 KB is refused before it is parsed, and one address gets 20 reports a minute, counted in
 * module scope. Without that, anyone who found the route could push the real errors off
 * /admin/errors, which shows only the newest 60. Who the report is attributed to always
 * comes from the session, never from the body.
 */

const MAX_BODY = 4000;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const seen = new Map<string, number[]>();

function caller(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for") ?? "";
  return fwd.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

function overLimit(ip: string): boolean {
  const now = Date.now();
  const recent = (seen.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    seen.set(ip, recent);
    return true;
  }
  recent.push(now);
  seen.set(ip, recent);
  // a long-lived instance should not grow this map without end
  if (seen.size > 5000) seen.clear();
  return false;
}

export async function POST(req: Request) {
  const ip = caller(req);
  if (overLimit(ip)) return Response.json({ ok: false, why: "rate" }, { status: 429 });

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY) return Response.json({ ok: false, why: "size" }, { status: 413 });
  const raw = await req.text().catch(() => "");
  if (raw.length > MAX_BODY) return Response.json({ ok: false, why: "size" }, { status: 413 });

  try {
    const body = JSON.parse(raw || "{}") as {
      message?: string;
      digest?: string;
      path?: string;
      userAgent?: string;
    };
    const user = await currentUser().catch(() => null);
    await db.appError.create({
      data: {
        message: String(body.message ?? "").slice(0, 800) || "unknown",
        digest: body.digest ? String(body.digest).slice(0, 200) : null,
        path: body.path ? String(body.path).slice(0, 300) : null,
        userId: user?.id ?? null,
        role: user?.role ?? null,
        userAgent: body.userAgent ? String(body.userAgent).slice(0, 300) : null,
      },
    });
  } catch {
    // a report that cannot be stored is not worth a second error page
  }
  return Response.json({ ok: true });
}
