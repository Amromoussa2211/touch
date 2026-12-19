/**
 * The terms promise a prompt when the text changes. This is what keeps that promise,
 * without putting a wall in front of anybody.
 *
 * A consent row is written for one person, one kind of text and one version, so the
 * platform can always say which version somebody accepted. The banner asks a single
 * question — does this signed-in person have a row for the current version? — and offers
 * the screen that records the answer. Nothing is blocked: a person who ignores the banner
 * keeps using the app, and signing out always works.
 */
import { cache } from "react";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { LEGAL_VERSION } from "./legal";

export const CONSENT_KINDS = ["TERMS", "PRIVACY"] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];

/**
 * What this person has not accepted at the current version. One query, deduped per
 * request: the banner is drawn by the layout, and a page must not pay for it twice.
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

/**
 * Whether this person has ever accepted any version, at all.
 *
 * It is what the consent screen uses to say the true thing: somebody whose account a salon
 * created at the counter was never asked before, so "the terms changed" is not what she is
 * looking at — she is being asked for the first time.
 */
export const everAccepted = cache(async (userId: string): Promise<boolean> => {
  if (!userId) return false;
  const row = await db.consent.findFirst({ where: { userId }, select: { id: true } });
  return Boolean(row);
});

/**
 * Recording an acceptance: one row per version, ever.
 *
 * The only error this may swallow is the duplicate row — the unique key doing its job when
 * somebody presses twice. Anything else is re-thrown, because a write that failed for
 * another reason must not look like an acceptance that was recorded.
 */
export async function recordConsent(userId: string, kinds: readonly ConsentKind[] = CONSENT_KINDS): Promise<void> {
  for (const kind of kinds) {
    try {
      await db.consent.create({ data: { userId, kind, version: LEGAL_VERSION } });
    } catch (error) {
      const duplicate = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!duplicate) throw error;
      // the row is already there, which is the same outcome: confirm it, then move on
      const row = await db.consent.findUnique({
        where: { userId_kind_version: { userId, kind, version: LEGAL_VERSION } },
        select: { id: true },
      });
      if (!row) throw error;
    }
  }
}

/**
 * Where to go after accepting: only a path on this site.
 *
 * A leading "//" or "/\" is how a browser reads an off-site address, and "/consent" would
 * send somebody straight back to the screen they just finished, so both are refused. The
 * fallback is the app's own home.
 */
export function safeNext(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (!value.startsWith("/")) return "/";
  // "/\evil.com" and "//evil.com" are both off-site to a browser
  if (value.length > 1 && (value[1] === "/" || value[1] === "\\")) return "/";
  // never bounce back to the consent screen itself, in any of its spellings
  if (value === "/consent" || value.startsWith("/consent?") || value.startsWith("/consent/")) return "/";
  return value;
}
