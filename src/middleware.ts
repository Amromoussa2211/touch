import { NextResponse, type NextRequest } from "next/server";

/**
 * Release gate 2: any hosted preview must be access-protected from the first
 * deploy. Vercel Deployment Protection is the primary lock; this is the second
 * one, and it costs nothing. It is a no-op locally (no DEMO_GATE_PASSWORD).
 */
const PASSWORD = process.env.DEMO_GATE_PASSWORD;
const USER = process.env.DEMO_GATE_USER ?? "touch";

/**
 * The one public door: the marketing page and the files it needs to render.
 * Everything else still asks for the password.
 */
const OPEN = ["/landing", "/fonts", "/icons", "/manifest.webmanifest", "/api/notifications/dispatch"];

export function middleware(req: NextRequest) {
  if (!PASSWORD) return NextResponse.next();
  const { pathname } = req.nextUrl;
  // /join was the provider door in old links and it has no page: send it to the one that exists
  if (pathname === "/join" || pathname === "/join/") return NextResponse.redirect(new URL("/join/stylist", req.url));
  if (OPEN.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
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
  // the door only guards pages: the build output, the fonts, the icons and the manifest are
  // already public (see OPEN), so they skip the function entirely instead of entering it
  matcher: ["/((?!_next/static|_next/image|favicon.ico|fonts/|icons/|manifest.webmanifest).*)"],
};
