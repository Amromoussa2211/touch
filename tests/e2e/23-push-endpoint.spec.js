// The push subscription is a URL this server POSTs to later, from inside the deployment.
// So the route keeps an endpoint only when it is a real browser's push service, and refuses
// everything else there instead of storing it. Before this, "starts with https://" was the
// whole check: any host on the network was kept, and the next notification was sent to it.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, signOut } = require("./helpers");

const BAD = "https://webhook.site/0b1c2d3e-1111-2222-3333-444455556666";
const GOOD = "https://fcm.googleapis.com/fcm/send/e2e-endpoint-for-the-subscribe-check";
const KEYS = { keys: { p256dh: "BExamplePublicKeyForTheSubscribeCheck", auth: "exampleAuthSecret" } };

test("an endpoint that is not a push service is refused at subscribe", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);

  const res = await page.request.post("/api/push/subscribe", { data: { endpoint: BAD, ...KEYS } });
  expect(res.status(), "a foreign host must not be stored").toBe(400);
  const body = await res.json();
  expect(body.error).toBe("bad subscription");
  expect(String(body.detail || "")).toMatch(/push service/i);

  await signOut(page);
});

test("a real push service endpoint is accepted, and can be removed again", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer2);

  const res = await page.request.post("/api/push/subscribe", { data: { endpoint: GOOD, ...KEYS } });
  expect(res.status(), "a real push service is what the app exists to send to").toBe(200);
  expect((await res.json()).ok).toBe(true);

  await page.request.delete("/api/push/subscribe", { data: { endpoint: GOOD } });
  await signOut(page);
});
