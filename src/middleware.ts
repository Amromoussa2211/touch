import { NextResponse, type NextRequest } from "next/server";

/**
 * The site is public. The demo password gate that used to live here is gone: it read
 * DEMO_GATE_PASSWORD and answered every page but the landing one with a 401 and a browser
 * password prompt. Amr asked for it off on 14 Dec 2026, before launch.
 *
 * Nothing here decides who may see what any more. Every private screen and route keeps its
 * own check: the /admin and /owner layouts re-read the session and the role before they
 * render, every owner action re-derives the salon from the session, and each API route
 * answers 401 on its own (uploads, notifications, push, owner visibility).
 *
 * What is left is one redirect: /join was the provider door in old links and it has no page.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/join" || pathname === "/join/") {
    return NextResponse.redirect(new URL("/join/stylist", req.url));
  }
  return NextResponse.next();
}

export const config = {
  // the build output, the fonts, the icons and the manifest never enter the function
  matcher: ["/((?!_next/static|_next/image|favicon.ico|fonts/|icons/|manifest.webmanifest).*)"],
};
