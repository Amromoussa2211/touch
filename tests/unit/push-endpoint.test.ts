/**
 * The push endpoint check, on its own: no database, no server, no browser.
 *
 * Two things are being pinned here. What arrives at /api/push/subscribe is accepted or
 * refused by these rules, and the send path refuses the same endpoints and never reaches
 * fetch, so a row written before the rules existed cannot be used either.
 *
 * Run with: npx tsx tests/unit/push-endpoint.test.ts
 */
import assert from "node:assert/strict";
import { checkPushEndpoint, postToPushService } from "../../src/lib/push-endpoint";

// ---------------------------------------------------------------- what a real browser sends

const accepted = [
  "https://fcm.googleapis.com/fcm/send/dQw4w9WgXcQ:APA91bH-example",
  "https://updates.push.services.mozilla.com/wpush/v2/gAAAAAB-example",
  "https://push.services.mozilla.com/wpush/v1/gAAAAAB-example",
  "https://web.push.apple.com/QGVsbG8td29ybGQtZXhhbXBsZQ",
  "https://wns2-par02p.notify.windows.com/w/?token=BQYAA-example",
  "https://bn1p.notify.windows.com/w/?token=BQYAA-example",
];

for (const endpoint of accepted) {
  const verdict = checkPushEndpoint(endpoint);
  assert.equal(verdict.ok, true, `a real push service endpoint was refused: ${endpoint} (${verdict.ok ? "" : verdict.reason})`);
}

// ------------------------------------------------------------------- what must never be kept

const refused: [string, string][] = [
  ["https://webhook.site/0b1c2d3e-1111-2222-3333-444455556666", "any host on the internet"],
  ["https://example.com/collect", "an ordinary site"],
  ["http://fcm.googleapis.com/fcm/send/abc", "plain http"],
  ["ftp://fcm.googleapis.com/fcm/send/abc", "a scheme that is not https"],
  ["javascript:alert(1)", "a scheme that is not a URL at all"],
  ["https://fcm.googleapis.com:8443/fcm/send/abc", "a non-standard port"],
  ["https://user:pass@fcm.googleapis.com/fcm/send/abc", "credentials in the URL"],
  ["https://169.254.169.254/latest/meta-data/", "the cloud metadata address"],
  ["https://127.0.0.1/push", "loopback"],
  ["https://10.0.0.5/push", "a private range"],
  ["https://192.168.1.10:443/push", "a private range on a port"],
  ["https://[::1]/push", "IPv6 loopback"],
  ["https://[fd00::1]/push", "IPv6 link-local"],
  ["https://localhost/push", "localhost by name"],
  ["https://push.localhost/push", "a localhost subdomain"],
  ["https://printer.local/push", "mDNS"],
  ["https://metadata.google.internal/push", "an internal name"],
  ["https://fcm.googleapis.com.evil.example/push", "a look-alike host"],
  ["https://evilfcm.googleapis.com/push", "a look-alike prefix"],
  ["https://fcm.googleapis.com./push", "a trailing dot"],
  ["https://evilnotify.windows.com/push", "a look-alike WNS suffix"],
  ["", "an empty string"],
];

for (const [endpoint, why] of refused) {
  const verdict = checkPushEndpoint(endpoint);
  assert.equal(verdict.ok, false, `${why} was accepted: ${endpoint}`);
}

// a body that is not a string at all is refused too, not coerced
for (const value of [undefined, null, 42, {}, ["https://fcm.googleapis.com/fcm/send/abc"]]) {
  assert.equal(checkPushEndpoint(value).ok, false, `a non-string endpoint was accepted: ${String(value)}`);
}

// --------------------------------------------------------------------- the send path itself

const realFetch = globalThis.fetch;
let calls = 0;
let seenInit: RequestInit | undefined;

async function sendPath() {
  globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
    calls++;
    seenInit = init;
    return new Response("", { status: 201 });
  }) as typeof fetch;

  try {
    // a bad endpoint is refused before the network is touched
    await assert.rejects(
      () => postToPushService("https://webhook.site/0b1c2d3e", { method: "POST", body: "x" }),
      /refused push endpoint/,
      "the send path did not refuse a bad host",
    );
    assert.equal(calls, 0, "the send path reached the network for a refused endpoint");

    await assert.rejects(() => postToPushService("https://169.254.169.254/latest/meta-data/", { method: "POST" }));
    assert.equal(calls, 0, "the send path reached the network for a metadata address");

    // a real one goes through, and never follows a redirect away from the service
    const res = await postToPushService("https://fcm.googleapis.com/fcm/send/dQw4w9WgXcQ", { method: "POST", body: "x" });
    assert.equal(res.status, 201);
    assert.equal(calls, 1, "a real push service endpoint was not sent to");
    assert.equal(seenInit?.redirect, "manual", "a redirect from a push service would be followed");
  } finally {
    globalThis.fetch = realFetch;
  }
}

sendPath()
  .then(() => console.log(`push endpoint checks passed (${accepted.length} accepted, ${refused.length + 5} refused)`))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
