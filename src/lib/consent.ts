/**
 * The terms promise a prompt when the text changes. This is what keeps that promise.
 *
 * A consent row is written for one person, one kind of text and one version, so the
 * platform can always say which version somebody accepted. The gate asks a single
 * question — does this signed-in person have a row for the current version? — and sends
 * them to /consent when the answer is no. Nothing changes for anyone who has accepted,
 * and a person who has never accepted is asked once, in one tap.
 */
import { cache } from "react";
import { db } from "./db";
import { LEGAL_VERSION } from "./legal";

export const CONSENT_KINDS = ["TERMS", "PRIVACY"] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];

/**
 * What this person has not accepted at the current version. One query, deduped per
 * request: the gate runs in the layout, and a page must not pay for it twice.
 */
export const missingConsents = cache(async (userId: string): Promise<ConsentKind[]> => {
  if (!userId) return [];
  const rows = await db.consent.findMany({
    where: { userId, version: LEGAL_VERSION, kind: { in: [...CONSENT_KINDS] } },
    select: { kind: true },
  });
  const have = new Set(rows.map((r) => r.kind));
  return CONSENT_KINDS.filter((k) => !have.has(k));
});

/** recording an acceptance: one row per version, ever, so a second press is not an error */
export async function recordConsent(userId: string, kinds: readonly ConsentKind[] = CONSENT_KINDS): Promise<void> {
  for (const kind of kinds) {
    try {
      await db.consent.create({ data: { userId, kind, version: LEGAL_VERSION } });
    } catch {
      // the row for this version already exists: the record stands as it is
    }
  }
}

/**
 * The screens the gate leaves alone.
 *
 * The legal texts themselves, the consent screen, signing in and the public pages have to
 * stay reachable or the gate becomes a loop: somebody with no consent row could not read
 * the text they are being asked to accept.
 */
export function consentExempt(pathname: string): boolean {
  const exempt = ["/consent", "/terms", "/privacy", "/login", "/welcome", "/landing", "/join"];
  if (exempt.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  // public pages that carry their own token: a shared receipt or a salon page
  if (pathname.startsWith("/r/") || pathname.startsWith("/receipt/")) return true;
  // the routes that answer with data, not screens
  if (pathname.startsWith("/api/") || pathname.startsWith("/uploads/")) return true;
  return false;
}

/** where to go back to after accepting: only a path on this site, never an outside URL */
export function safeNext(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}
