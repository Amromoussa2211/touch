import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { checkPushEndpoint } from "@/lib/push-endpoint";

/**
 * The browser hands us its push subscription; we keep it against the signed-in
 * person. The endpoint is the identity: subscribing again from the same install
 * updates the row instead of adding a second one, and a browser that changes
 * hands (another account signed in) moves with the person who just used it.
 *
 * That row is also a URL this server will POST to from inside the deployment, so
 * the endpoint has to be a real push service's and nothing else (see
 * lib/push-endpoint.ts): a refused endpoint fails the call here rather than
 * becoming a request the server makes later on the subscriber's word.
 */

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const endpoint = String(body?.endpoint ?? "");
  const p256dh = String(body?.keys?.p256dh ?? "");
  const auth = String(body?.keys?.auth ?? "");
  const verdict = checkPushEndpoint(endpoint);
  if (!verdict.ok) {
    return NextResponse.json({ error: "bad subscription", detail: verdict.reason }, { status: 400 });
  }
  if (!p256dh || !auth) {
    return NextResponse.json({ error: "bad subscription", detail: "the subscription keys are missing" }, { status: 400 });
  }

  const userAgent = req.headers.get("user-agent")?.slice(0, 300) ?? null;
  await db.pushSubscription.upsert({
    where: { endpoint },
    create: { userId: session.userId, endpoint, p256dh, auth, userAgent },
    update: { userId: session.userId, p256dh, auth, userAgent, lastSeenAt: new Date(), failureCount: 0 },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const endpoint = String(body?.endpoint ?? "");
  if (!endpoint) return NextResponse.json({ error: "bad request" }, { status: 400 });

  // only the person the row belongs to may remove it
  await db.pushSubscription.deleteMany({ where: { endpoint, userId: session.userId } });
  return NextResponse.json({ ok: true });
}
