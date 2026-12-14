"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { countryOf } from "./countries";
import { COUNTRY_COOKIE } from "./country-pref";

/**
 * Picking a market on search or the map.
 *
 * The choice is written to a cookie and the browser is sent back to the same screen, so the
 * market survives a reload, a deep link without the query param, and any cache in front of the
 * page: the server reads the cookie on the next request and renders that market.
 */
export async function chooseMarket(formData: FormData) {
  const country = countryOf(String(formData.get("code") ?? "EG"));
  const jar = await cookies();
  jar.set(COUNTRY_COOKIE, country.code, { httpOnly: false, sameSite: "lax", path: "/", maxAge: 31536000 });
  const to = String(formData.get("to") ?? "/search");
  redirect(to.startsWith("/") ? to : "/search");
}
