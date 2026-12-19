import { db } from "./db";
import { currentUser } from "./session";

/**
 * The audit log: one row per action that changes money, visibility or an account.
 *
 * Written by the action itself, with the person who did it as the platform saw them.
 * It never throws: a missing log row must not fail the action it describes.
 */
export type AuditAction =
  | "SALON_SUSPENDED"
  | "SALON_RESUMED"
  | "SALON_VISIBILITY"
  | "INVOICE_PAID"
  | "TRANSFER_RECORDED"
  | "SUBSCRIPTION_RENEWAL"
  | "SUBSCRIPTION_TRIAL_STARTED"
  | "REVIEW_HIDDEN"
  | "REVIEW_RESTORED"
  | "IMAGE_HIDDEN"
  | "IMAGE_RESTORED"
  | "PHOTO_APPROVED"
  | "PHOTO_REJECTED"
  | "CONSENT_ACCEPTED"
  | "USER_BLOCKED"
  | "USER_RESTORED"
  | "ACCOUNT_DELETED"
  | "PHONE_CHANGED"
  | "PHONE_CHANGE_REJECTED"
  | "PRODUCT_SAVED"
  | "PRODUCT_DELETED"
  | "ORDER_STATUS"
  | "BOOKING_ATTENDED"
  | "BOOKING_NO_SHOW"
  | "BOOKING_UNRESOLVED"
  | "BOOKING_MANUAL"
  | "PAYMENT_RECORDED"
  | "SETTINGS_CHANGED";

export async function audit(entry: {
  action: AuditAction;
  targetType?: string;
  targetId?: string;
  detail?: string;
  actor?: { id: string; name: string; role: string } | null;
}): Promise<void> {
  try {
    const who = entry.actor === undefined ? await currentUser() : entry.actor;
    await db.auditLog.create({
      data: {
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        detail: entry.detail ?? null,
        actorId: who?.id ?? null,
        actorName: who?.name ?? null,
        actorRole: who?.role ?? null,
      },
    });
  } catch (e) {
    console.error("[audit]", entry.action, e instanceof Error ? e.message : e);
  }
}
