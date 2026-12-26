import { createCipheriv, createECDH, createHmac, createPrivateKey, randomBytes, sign } from "node:crypto";
import { after } from "next/server";
import { db } from "./db";
import { checkPushEndpoint, postToPushService } from "./push-endpoint";

/**
 * Web push, with no dependency: the message body is encrypted exactly as RFC 8291
 * says (aes128gcm, RFC 8188 content coding) and signed with a VAPID JWT (RFC 8292),
 * using only node:crypto. A wrong byte here shows up as a push service rejection,
 * so the encryption is checked against the RFC's own test vector when this file changes
 * (the check script that did it was removed in the cleanup).
 *
 * The keys are environment variables and never live in the repo:
 *   NEXT_PUBLIC_VAPID_PUBLIC_KEY  the public half, also handed to the browser
 *   VAPID_PRIVATE_KEY             the private half, server only
 *   VAPID_SUBJECT                 mailto: or https: address the push service can reach
 */

export type PushKeys = { publicKey: string; privateKey: string; subject: string };

const b64u = (buf: Buffer): string => buf.toString("base64url");
const unb64u = (s: string): Buffer => Buffer.from(s, "base64url");

export function vapidKeys(): PushKeys | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
  const privateKey = process.env.VAPID_PRIVATE_KEY ?? "";
  const subject = process.env.VAPID_SUBJECT ?? "";
  if (!publicKey || !privateKey || !subject) return null;
  return { publicKey, privateKey, subject };
}

export const pushConfigured = (): boolean => vapidKeys() !== null;

/** HKDF-SHA256 (RFC 5869): extract with `salt`, then expand with `info` */
function hkdf(salt: Buffer, ikm: Buffer, info: Buffer, length: number): Buffer {
  const prk = createHmac("sha256", salt).update(ikm).digest();
  const blocks: Buffer[] = [];
  let prev = Buffer.alloc(0);
  let size = 0;
  for (let counter = 1; size < length; counter++) {
    prev = createHmac("sha256", prk)
      .update(Buffer.concat([prev, info, Buffer.from([counter])]))
      .digest();
    blocks.push(prev);
    size += prev.length;
  }
  return Buffer.concat(blocks).subarray(0, length);
}

/**
 * One aes128gcm record (RFC 8188) carrying `plaintext` for one subscription.
 * The ephemeral key and salt are arguments so the RFC 8291 test vector can pin them.
 */
export function encryptPayload(
  plaintext: Buffer,
  uaPublicB64: string,
  authSecretB64: string,
  opts: { salt?: Buffer; asPrivate?: Buffer; recordSize?: number } = {},
): Buffer {
  const uaPublic = unb64u(uaPublicB64);
  const authSecret = unb64u(authSecretB64);
  if (uaPublic.length !== 65) throw new Error("p256dh must be a 65-byte uncompressed P-256 point");
  if (authSecret.length !== 16) throw new Error("auth secret must be 16 bytes");

  const ecdh = createECDH("prime256v1");
  if (opts.asPrivate) ecdh.setPrivateKey(opts.asPrivate);
  else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();

  const shared = ecdh.computeSecret(uaPublic);
  const authInfo = Buffer.concat([Buffer.from("WebPush: info\0", "utf8"), uaPublic, asPublic]);
  const ikm = hkdf(authSecret, shared, authInfo, 32);

  const salt = opts.salt ?? randomBytes(16);
  const cek = hkdf(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0", "utf8"), 16);
  const nonce = hkdf(salt, ikm, Buffer.from("Content-Encoding: nonce\0", "utf8"), 12);

  // 0x02 marks the last record: without it a push service pads the plaintext with zeros
  const padded = Buffer.concat([plaintext, Buffer.from([2])]);
  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const body = Buffer.concat([cipher.update(padded), cipher.final(), cipher.getAuthTag()]);

  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(opts.recordSize ?? 4096, 0);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

/** the VAPID private key as a KeyObject, built from the raw 32-byte d plus the 65-byte public point */
function privateKeyObject(keys: PushKeys) {
  const pub = unb64u(keys.publicKey);
  if (pub.length !== 65) throw new Error("VAPID public key must be a 65-byte uncompressed P-256 point");
  return createPrivateKey({
    key: {
      kty: "EC",
      crv: "P-256",
      x: b64u(pub.subarray(1, 33)),
      y: b64u(pub.subarray(33, 65)),
      d: b64u(unb64u(keys.privateKey)),
    },
    format: "jwk",
  });
}

/** `vapid t=<jwt>,k=<public key>` for one push service origin */
export function vapidHeader(endpoint: string, keys: PushKeys): string {
  const aud = new URL(endpoint).origin;
  const header = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" }), "utf8"));
  const claims = b64u(
    Buffer.from(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60, sub: keys.subject }), "utf8"),
  );
  const unsigned = `${header}.${claims}`;
  const signature = sign("sha256", Buffer.from(unsigned, "utf8"), { key: privateKeyObject(keys), dsaEncoding: "ieee-p1363" });
  return `vapid t=${unsigned}.${b64u(signature)},k=${keys.publicKey}`;
}

export type PushPayload = { title: string; body: string; href?: string | null; icon?: string | null; tag?: string };

export type PushResult = { ok: boolean; status: number; gone: boolean; error?: string };

/**
 * Sends one message to one subscription. `gone` means the push service says this
 * browser is gone (404/410) and the row should be dropped.
 */
export async function sendWebPush(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
): Promise<PushResult> {
  const keys = vapidKeys();
  if (!keys) return { ok: false, status: 0, gone: false, error: "push not configured" };

  // the endpoint was checked when it arrived, but a row stored before that check existed
  // must not be able to aim this request anywhere: an endpoint this server would refuse is
  // treated as a browser that is gone, which drops the row on the caller's side
  const verdict = checkPushEndpoint(sub.endpoint);
  if (!verdict.ok) return { ok: false, status: 0, gone: true, error: `refused push endpoint: ${verdict.reason}` };

  let body: Buffer;
  let authorization: string;
  try {
    body = encryptPayload(Buffer.from(JSON.stringify(payload), "utf8"), sub.p256dh, sub.auth);
    authorization = vapidHeader(sub.endpoint, keys);
  } catch (e) {
    return { ok: false, status: 0, gone: false, error: e instanceof Error ? e.message : "encrypt failed" };
  }

  try {
    const res = await postToPushService(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: authorization,
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: "86400",
        Urgency: "high",
      },
      body: new Uint8Array(body),
    });
    if (res.ok) return { ok: true, status: res.status, gone: false };
    const text = await res.text().catch(() => "");
    return {
      ok: false,
      status: res.status,
      gone: res.status === 404 || res.status === 410,
      error: `${res.status} ${text}`.trim().slice(0, 300),
    };
  } catch (e) {
    return { ok: false, status: 0, gone: false, error: e instanceof Error ? e.message : "network error" };
  }
}

type Sendable = { id: string; userId: string; title: string; body: string; href: string | null; icon: string | null };

/**
 * Pushes a set of notification rows to every device of every person they belong
 * to, and records what happened on the row so a retry never sends twice.
 */
export async function pushNotifications(
  rows: Sendable[],
): Promise<{ sent: number; failed: number; gone: number; dropped: number }> {
  const out = { sent: 0, failed: 0, gone: 0, dropped: 0 };
  if (!rows.length || !pushConfigured()) return out;

  const byUser = new Map<string, Sendable[]>();
  for (const r of rows) byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r]);

  const subs = await db.pushSubscription.findMany({
    where: { userId: { in: [...byUser.keys()] } },
    select: { id: true, userId: true, endpoint: true, p256dh: true, auth: true },
  });
  if (!subs.length) {
    // nothing to send to: mark them pushed so the dispatcher stops looking
    await db.notification.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { pushedAt: new Date() } });
    return out;
  }

  for (const row of rows) {
    const devices = subs.filter((s) => s.userId === row.userId);
    let anySent = false;
    let lastError: string | null = null;
    for (const device of devices) {
      // a stored endpoint this server would never POST to is not a device any more: the row
      // goes instead of the fetch, so nothing is ever sent to a host that was not a push service
      const verdict = checkPushEndpoint(device.endpoint);
      if (!verdict.ok) {
        out.dropped++;
        lastError = `refused push endpoint: ${verdict.reason}`;
        await db.pushSubscription.delete({ where: { id: device.id } }).catch(() => {});
        continue;
      }
      const res = await sendWebPush(device, {
        title: row.title,
        body: row.body,
        href: row.href,
        icon: row.icon,
        tag: row.id,
      });
      if (res.ok) {
        anySent = true;
        out.sent++;
        await db.pushSubscription.update({ where: { id: device.id }, data: { lastSeenAt: new Date(), failureCount: 0 } });
      } else if (res.gone) {
        out.gone++;
        await db.pushSubscription.delete({ where: { id: device.id } }).catch(() => {});
      } else {
        out.failed++;
        lastError = res.error ?? "push failed";
        await db.pushSubscription.update({ where: { id: device.id }, data: { failureCount: { increment: 1 } } }).catch(() => {});
      }
    }
    await db.notification
      .update({
        where: { id: row.id },
        data: { pushedAt: new Date(), pushError: anySent ? null : lastError },
      })
      .catch(() => {});
  }
  return out;
}

/**
 * Sends the push for a notification that just happened, after the response has
 * gone out, so the action the person took is never waiting on a push service.
 */
export function queuePush(notificationId: string): void {
  const run = async () => {
    try {
      const row = await db.notification.findUnique({
        where: { id: notificationId },
        select: { id: true, userId: true, title: true, body: true, href: true, icon: true, pushedAt: true, readAt: true },
      });
      if (!row || row.pushedAt || row.readAt) return;
      await pushNotifications([row]);
    } catch (e) {
      console.error("[queuePush]", e instanceof Error ? e.message : e);
    }
  };
  try {
    after(run);
  } catch {
    // outside a request scope there is nothing to defer to
    void run();
  }
}
