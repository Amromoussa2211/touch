import { NextResponse } from "next/server";
import { SIGNUP_TYPE_COOKIE } from "@/lib/session";

/**
 * /join/salon is the URL anyone types when they want to list a salon. The salon form lives
 * beside the stylist one at /join/stylist, which picks between them from this cookie, so set
 * the cookie here and hand the visit over instead of answering 404.
 */
export function GET(req: Request) {
  const res = NextResponse.redirect(new URL("/join/stylist", req.url));
  res.cookies.set(SIGNUP_TYPE_COOKIE, "salon", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
