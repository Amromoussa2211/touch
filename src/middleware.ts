import { NextResponse, type NextRequest } from "next/server";

/**
 * Release gate 2: any hosted preview must be access-protected from the first
 * deploy. Vercel Deployment Protection is the primary lock; this is the second
 * one, and it costs nothing. It is a no-op locally (no DEMO_GATE_PASSWORD).
 */
const PASSWORD = process.env.DEMO_GATE_PASSWORD;
const USER = process.env.DEMO_GATE_USER ?? "touch";

export function middleware(req: NextRequest) {
  if (!PASSWORD) return NextResponse.next();
  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const idx = decoded.indexOf(":");
    if (decoded.slice(0, idx) === USER && decoded.slice(idx + 1) === PASSWORD) {
      return NextResponse.next();
    }
  }
  return new NextResponse("Touch demo — access restricted", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Touch demo", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
