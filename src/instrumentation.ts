/**
 * Runs once when a server instance starts, before the first request is answered.
 *
 * The session cookie is the only thing between a signed-out visitor and someone else's
 * account, so a production instance with no real SESSION_SECRET stops here instead of
 * quietly signing sessions with a string that is in the repository.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") return;
  const { assertSessionSecret } = await import("./lib/session-secret");
  assertSessionSecret();
}
