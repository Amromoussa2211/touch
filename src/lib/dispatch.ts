import { randomUUID } from "node:crypto";
import { db } from "./db";
import { pushConfigured, pushNotifications } from "./push";

/**
 * The one clock in the notification system.
 *
 * Reminders are written when a booking is confirmed and wait for their own
 * moment; everything else is pushed the instant it happens. This runs the due
 * ones. It is safe to call at any time, from any number of callers: every row is
 * claimed in the database before it is sent, and a row another caller already
 * claimed is simply skipped, so two clocks firing together cannot send twice.
 * A claim older than five minutes is treated as a dead instance and retaken.
 */
export type DispatchResult = {
  due: number;
  remindersClosed: number;
  claimed: number;
  sent: number;
  failed: number;
  gone: number;
  remindersMarked: number;
  skipped?: string;
};

const CLAIM_STALE_MS = 5 * 60 * 1000;

export async function runDispatch(): Promise<DispatchResult> {
  const out: DispatchResult = { due: 0, remindersClosed: 0, claimed: 0, sent: 0, failed: 0, gone: 0, remindersMarked: 0 };
  // a reminder whose appointment has already happened can never be sent: it is closed
  // out with the reason on the row, so the queue stops looking like it is stuck
  out.remindersClosed = await closeRemindersForPastAppointments();
  if (!pushConfigured()) {
    out.skipped = "push-not-configured";
    return out;
  }

  const now = new Date();
  const stale = new Date(now.getTime() - CLAIM_STALE_MS);
  const rows = await db.notification.findMany({
    where: {
      scheduledFor: { lte: now },
      pushedAt: null,
      readAt: null,
      OR: [{ claimedAt: null }, { claimedAt: { lt: stale } }],
    },
    orderBy: { scheduledFor: "asc" },
    take: 50,
    select: { id: true, userId: true, title: true, body: true, href: true, icon: true, dedupeKey: true },
  });
  out.due = rows.length;

  const token = randomUUID();
  const claimed: { id: string; userId: string; title: string; body: string; href: string | null; icon: string | null; dedupeKey: string | null }[] = [];
  for (const row of rows) {
    // the claim is the lock: only the caller whose update changed a row may send it
    const res = await db.notification.updateMany({
      where: { id: row.id, pushedAt: null, OR: [{ claimedAt: null }, { claimedAt: { lt: stale } }] },
      data: { claimedAt: now, claimToken: token },
    });
    if (res.count === 1) claimed.push(row);
  }
  out.claimed = claimed.length;
  if (!claimed.length) return out;

  const result = await pushNotifications(claimed.map((r) => ({ id: r.id, userId: r.userId, title: r.title, body: r.body, href: r.href, icon: r.icon })));
  out.sent = result.sent;
  out.failed = result.failed;
  out.gone = result.gone;
  out.remindersMarked = await syncReminderQueue(claimed);
  return out;
}

/**
 * Reminders written before the dispatcher existed, for appointments that have
 * since passed, are not a queue: they are history. Marking them skipped with the
 * reason is the honest state, and it keeps the queue screen to what is still live.
 */
async function closeRemindersForPastAppointments(): Promise<number> {
  try {
    const res = await db.$executeRawUnsafe(
      `UPDATE "Reminder" AS r
          SET "status" = 'SKIPPED', "error" = 'فات ميعاد الحجز قبل ما الإرسال يشتغل'
         FROM "Booking" AS b
        WHERE r."bookingId" = b."id" AND r."status" = 'PENDING' AND b."startsAt" < now()`
    );
    return Number(res ?? 0);
  } catch (e) {
    console.error("[dispatch] close stale reminders", e instanceof Error ? e.message : e);
    return 0;
  }
}

/**
 * The reminder screen keeps its own queue rows. When a reminder's moment comes
 * and the notification goes out, that row must stop saying it is still waiting,
 * otherwise the screen is honest about a queue that no longer exists.
 */
async function syncReminderQueue(rows: { dedupeKey: string | null }[]): Promise<number> {
  let marked = 0;
  for (const row of rows) {
    const key = row.dedupeKey ?? "";
    const m = /^BOOKING_REMINDER_(24|1):(.+)$/.exec(key);
    if (!m) continue;
    const kind = m[1] === "24" ? "H24" : "H1";
    try {
      const res = await db.reminder.updateMany({
        where: { bookingId: m[2], kind, status: "PENDING" },
        data: { status: "SENT", sentAt: new Date() },
      });
      marked += res.count;
    } catch (e) {
      console.error("[dispatch] reminder sync", e instanceof Error ? e.message : e);
    }
  }
  return marked;
}
