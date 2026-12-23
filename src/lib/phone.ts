/**
 * One place for how a phone number is written in each market.
 *
 * Egypt keeps the local form the app has always stored (0 + 10 digits), so rows created
 * before this existed and rows created after it are the same string. Every other market
 * is stored in E.164 with the plus, which is what a WhatsApp sender needs.
 */
export type PhoneRule = { dial: string; re: RegExp; hint: string; placeholder: string };

// Nobody is made to write a number one way. The hint says the forms we take, and the
// server turns whatever came in into the one stored form.
export const PHONE_RULES: Record<string, PhoneRule> = {
  EG: { dial: "20", re: /^1[0125]\d{8}$/, hint: "رقم مصري · اكتبيه بالـ 0 أو من غيره، وبكود الدولة كمان", placeholder: "010 2345 6789" },
  SA: { dial: "966", re: /^5\d{8}$/, hint: "رقم سعودي · اكتبيه بالـ 0 أو من غيره، وبكود الدولة كمان", placeholder: "051 234 5678" },
  AE: { dial: "971", re: /^5\d{8}$/, hint: "رقم إماراتي · اكتبيه بالـ 0 أو من غيره، وبكود الدولة كمان", placeholder: "050 123 4567" },
  CY: { dial: "357", re: /^9\d{7}$/, hint: "رقم قبرصي · اكتبيه بالـ 0 أو من غيره، وبكود الدولة كمان", placeholder: "99 123456" },
};

/**
 * Arabic-Indic (٠-٩) and Persian (۰-۹) digits as plain ASCII, everything else untouched.
 *
 * A phone number typed on an Arabic keyboard arrives in those digits. Every check here
 * counts with \d, which is ASCII only, so the number read as empty, was refused, and no
 * code was sent. Converting first is what makes the keyboard the person uses irrelevant.
 */
export function toAsciiDigits(raw: string): string {
  return raw.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) & 0xf));
}

function shapeOf(raw: string, code: string): string | null {
  const rule = PHONE_RULES[code];
  let digits = toAsciiDigits(raw).replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith(rule.dial)) digits = digits.slice(rule.dial.length);
  // the trunk zero people type locally is not part of the number
  while (digits.startsWith("0")) digits = digits.slice(1);
  return rule.re.test(digits) ? digits : null;
}

/**
 * The stored form of a number, or null when it fits no market we serve.
 *
 * The chosen country decides when the number fits it. When it does not, a number that fits
 * exactly one other market is still accepted as that market, so a stale picker never turns a
 * correct number into an error. Saudi and UAE numbers share a shape, so for those the picker wins.
 */
export function normalizePhone(raw: string, country: string): string | null {
  const code = resolveCountry(raw, country);
  if (!code) return null;
  const digits = shapeOf(raw, code);
  if (!digits) return null;
  return code === "EG" ? "0" + digits : "+" + PHONE_RULES[code].dial + digits;
}

/**
 * The market a typed number belongs to, so the field can follow the number instead of
 * whatever market the browser last browsed.
 *
 * The chosen country wins while the number fits it. A number that fits exactly one other
 * market is that market. When the picker names a market the number does not fit and two
 * markets share the shape, only a written country code settles it; otherwise null, and the
 * field leaves the picker alone.
 */
export function resolveCountry(raw: string, chosen: string): string | null {
  if (shapeOf(raw, chosen)) return chosen;
  const fits = Object.keys(PHONE_RULES).filter((code) => shapeOf(raw, code));
  if (fits.length === 1) return fits[0];
  const digits = toAsciiDigits(raw).replace(/\D/g, "").replace(/^00/, "");
  const byDial = Object.keys(PHONE_RULES).filter((code) => digits.startsWith(PHONE_RULES[code].dial) && shapeOf(raw, code));
  return byDial.length === 1 ? byDial[0] : null;
}

export function phoneHint(country: string): string {
  return (PHONE_RULES[country] ?? PHONE_RULES.EG).hint;
}

export function phonePlaceholder(country: string): string {
  return (PHONE_RULES[country] ?? PHONE_RULES.EG).placeholder;
}

/** the market a stored number belongs to: the local Egyptian form, else the E.164 dial code */
export function countryOfPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = toAsciiDigits(phone).replace(/\D/g, "");
  if (!digits) return null;
  if (/^01[0125]\d{8}$/.test(digits)) return "EG";
  for (const [code, rule] of Object.entries(PHONE_RULES)) {
    if (code === "EG") continue;
    if (digits.startsWith(rule.dial) && rule.re.test(digits.slice(rule.dial.length))) return code;
  }
  return null;
}
