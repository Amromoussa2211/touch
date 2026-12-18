/**
 * One place for how a phone number is written in each market.
 *
 * Egypt keeps the local form the app has always stored (0 + 10 digits), so rows created
 * before this existed and rows created after it are the same string. Every other market
 * is stored in E.164 with the plus, which is what a WhatsApp sender needs.
 */
export type PhoneRule = { dial: string; re: RegExp; hint: string; placeholder: string };

export const PHONE_RULES: Record<string, PhoneRule> = {
  EG: { dial: "20", re: /^1[0125]\d{8}$/, hint: "رقم مصري · 11 رقم", placeholder: "010 2345 6789" },
  SA: { dial: "966", re: /^5\d{8}$/, hint: "رقم سعودي · 9 أرقام يبدأ بـ 5", placeholder: "051 234 5678" },
  AE: { dial: "971", re: /^5\d{8}$/, hint: "رقم إماراتي · 9 أرقام يبدأ بـ 5", placeholder: "050 123 4567" },
  CY: { dial: "357", re: /^9\d{7}$/, hint: "رقم قبرصي · 8 أرقام", placeholder: "99 123456" },
};

function shapeOf(raw: string, code: string): string | null {
  const rule = PHONE_RULES[code];
  let digits = raw.replace(/\D/g, "");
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
  const chosen = shapeOf(raw, country);
  if (chosen) return country === "EG" ? "0" + chosen : "+" + PHONE_RULES[country].dial + chosen;
  const fits = Object.keys(PHONE_RULES).filter((code) => shapeOf(raw, code));
  if (fits.length !== 1) return null;
  const code = fits[0];
  const digits = shapeOf(raw, code)!;
  return code === "EG" ? "0" + digits : "+" + PHONE_RULES[code].dial + digits;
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
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (/^01[0125]\d{8}$/.test(digits)) return "EG";
  for (const [code, rule] of Object.entries(PHONE_RULES)) {
    if (code === "EG") continue;
    if (digits.startsWith(rule.dial) && rule.re.test(digits.slice(rule.dial.length))) return code;
  }
  return null;
}
