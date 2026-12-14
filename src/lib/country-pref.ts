import { cookies } from "next/headers";
import { countryOf } from "./countries";

export const COUNTRY_COOKIE = "touch_country";

/**
 * The market this customer is looking at: the one they last picked on the search or map
 * screen, else Egypt. There is no country on the user row, so the cookie is the record.
 */
export async function preferredCountry() {
  const jar = await cookies();
  return countryOf(jar.get(COUNTRY_COOKIE)?.value);
}
