/**
 * A push subscription's endpoint is a URL the browser hands us, and the server POSTs to it
 * later, from inside the deployment. Storing one is storing a request this server will make
 * on someone else's word, so "it starts with https://" is not a check: it lets a subscriber
 * aim the server at any host that answers only from the inside, and the notification that
 * follows turns the app into a way to reach it.
 *
 * So an endpoint is accepted only when it is a plain https URL on a host a real browser's
 * push service uses, with no port, no credentials and no address instead of a name. The same
 * check runs again before every send, so a row written before this file existed cannot be
 * used either, and the one function that talks to a push service refuses to call fetch at all
 * when the check fails.
 */

/** the push services the browsers Touch supports actually use */
const PUSH_HOSTS = [
  "fcm.googleapis.com", // Chrome, Edge, Brave, Opera, Vivaldi, Samsung Internet
  "updates.push.services.mozilla.com", // Firefox
  "push.services.mozilla.com", // older Firefox
  "web.push.apple.com", // Safari on macOS and iOS home-screen apps
];

/** Windows Notification Service: every endpoint is <something>.notify.windows.com */
const PUSH_SUFFIXES = [".notify.windows.com"];

/** a dotted quad, which is an address and never a push service */
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export type EndpointVerdict = { ok: true; url: URL } | { ok: false; reason: string };

/**
 * Whether this server may POST to `raw`. The reason string is safe to show: it says which
 * rule refused the endpoint, not what the server knows.
 */
export function checkPushEndpoint(raw: unknown): EndpointVerdict {
  if (typeof raw !== "string" || raw.trim() === "") return { ok: false, reason: "the endpoint is missing" };
  if (raw.length > 2000) return { ok: false, reason: "the endpoint is too long" };

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "the endpoint is not a URL" };
  }

  if (url.protocol !== "https:") return { ok: false, reason: "the endpoint must be https" };
  if (url.username || url.password) return { ok: false, reason: "the endpoint must not carry credentials" };
  if (url.port !== "") return { ok: false, reason: "the endpoint must not set a port" };

  const host = url.hostname.toLowerCase();
  if (!host) return { ok: false, reason: "the endpoint has no host" };
  if (host.startsWith("[") || host.includes(":") || IPV4.test(host)) {
    return { ok: false, reason: "the endpoint host must be a name, not an address" };
  }
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return { ok: false, reason: "the endpoint host is not a push service" };
  }

  const allowed = PUSH_HOSTS.includes(host) || PUSH_SUFFIXES.some((suffix) => host.endsWith(suffix));
  if (!allowed) return { ok: false, reason: "the endpoint host is not a web-push service" };

  return { ok: true, url };
}

/**
 * The only way this app reaches a push service, so the check cannot be skipped by a caller
 * that forgets it. A redirect is never followed: the push services do not redirect, and one
 * would take the request to a host the allowlist never saw.
 */
export async function postToPushService(endpoint: string, init: RequestInit): Promise<Response> {
  const verdict = checkPushEndpoint(endpoint);
  if (!verdict.ok) throw new Error(`refused push endpoint: ${verdict.reason}`);
  return fetch(verdict.url.toString(), { ...init, redirect: "manual" });
}
