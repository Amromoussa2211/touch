/**
 * The key behind the session cookie, and the rule that a production boot cannot run without it.
 *
 * The cookie is an HMAC over `{userId, role, name, phone}`, so the key is the whole of the
 * authentication: with the old fallback string anyone who read this repository could mint a
 * session for any user id, the super admin included. Outside production the fallback stays so
 * `npm run dev` needs no setup; in production there is no fallback at all.
 */

/** the value this app used to fall back to; a production boot with it signs forgeable sessions */
export const DEV_ONLY_SECRET = "dev-only-secret";

/** 32 characters is the shortest secret that is not worth guessing; `openssl rand -base64 32` gives 44 */
export const MIN_SECRET_LENGTH = 32;

let cached: string | null = null;

/**
 * The key, resolved once per process. Throws in production when it is missing, still the
 * development string, or too short to be a real secret.
 */
export function sessionSecret(): string {
  if (cached) return cached;
  const fromEnv = (process.env.SESSION_SECRET ?? "").trim();
  if (process.env.NODE_ENV === "production") {
    if (!fromEnv || fromEnv === DEV_ONLY_SECRET) {
      throw new Error(
        "SESSION_SECRET is missing or still the development value. Set it to a long random string (openssl rand -base64 32) before running in production.",
      );
    }
    if (fromEnv.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `SESSION_SECRET is ${fromEnv.length} characters; production needs at least ${MIN_SECRET_LENGTH} (openssl rand -base64 32).`,
      );
    }
  }
  cached = fromEnv || DEV_ONLY_SECRET;
  return cached;
}

/** the startup check: called once when a server instance boots, so a misconfigured deploy fails loudly */
export function assertSessionSecret(): void {
  sessionSecret();
}
