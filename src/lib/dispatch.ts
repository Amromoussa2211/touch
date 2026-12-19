import { randomUUID } from "node:crypto";
import { db } from "./db";
import { pushConfigured, pushNotifications } from "./push";
import { notify, notifySalonOwner } from "./notifications";
import { longDateIn } from "./format";
import { expireUnpaidOrders } from "./shop-actions";
import { audit } from "./audit";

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
  expired: number;
  remindersClosed: number;
  claimed: number;
  sent: number;
  failed: number;
  gone: number;
  remindersMarked: number;
  ordersExpired: number;
  renewalsReminded: number;
  visitsClosed: number;
  skipped?: string;
};

const CLAIM_STALE_MS = 5 * 60 * 1000;

export async function runDispatch(): Promise<DispatchResult> {
  const out: DispatchResult = { due: 0, expired: 0, remindersClosed: 0, claimed: 0, sent: 0, failed: 0, gone: 0, remindersMarked: 0, ordersExpired: 0, renewalsReminded: 0, visitsClosed: 0 };
  // a reminder whose appointment has already happened can never be sent: it is closed
  // out with the reason on the row, so the queue stops looking like it is stuck
  out.remindersClosed = await closeRemindersForPastAppointments();
  // a request nobody answered runs out of time and stops holding its slot
  out.expired = await expirePendingRequests();
  // a visit nobody answered stops waiting to be answered, into a neutral state
  out.visitsClosed = await closeUnansweredVisits();
  // an InstaPay order nobody paid inside the limit closes itself and the stock goes back
  out.ordersExpired = await expireUnpaidOrders();
  // a week before a subscription renews, the salon hears about it once
  out.renewalsReminded = await remindRenewals();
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
 * A subscription that renews inside the next seven days gets one reminder, keyed to
 * that renewal date so the next tick does not send it again.
 */
export async function remindRenewals(): Promise<number> {
  const now = new Date();
  const soon = new Date(now.getTime() + 7 * 86400000);
  const rows = await db.salonSubscription.findMany({
    where: { status: "ACTIVE", renewsAt: { gte: now, lte: soon } },
    select: { salonId: true, renewsAt: true, plan: true, price: true },
    take: 200,
  });
  let sent = 0;
  for (const r of rows) {
    try {
      const renewsOn = longDateIn(r.renewsAt, "ar", "Africa/Cairo");
      const renewsOnEn = longDateIn(r.renewsAt, "en", "Africa/Cairo");
      await notifySalonOwner(r.salonId, "SUBSCRIPTION_RENEWS_SOON", {
        plan: r.plan,
        amount: r.price,
        renewsOn,
        renewsOnEn,
        dedupeKey: `renew:${r.salonId}:${r.renewsAt.toISOString().slice(0, 10)}`,
      });
      sent += 1;
    } catch (e) {
      console.error("[remindRenewals]", r.salonId, e instanceof Error ? e.message : e);
    }
  }
  return sent;
}

/**
 * A pending request that nobody answered expires: twelve hours after it was made, or
 * two hours before the appointment if that comes first, per the salon's own settings.
 * The slot frees itself the moment this runs, and both sides are told why.
 */
async function expirePendingRequests(): Promise<number> {
  let rows: { id: string; customerId: string; salonId: string; startsAt: Date; serviceName: string; serviceNameEn: string | null }[] = [];
  try {
    rows = await db.$queryRawUnsafe(
      `UPDATE "Booking" AS b
          SET "status" = 'CANCELLED',
              "cancelReason" = 'محدش رد على الطلب في الوقت',
              "cancelledBy" = 'SYSTEM',
              "cancelledAt" = now()
         FROM "Salon" AS s, "Service" AS sv
        WHERE b."salonId" = s."id" AND b."serviceId" = sv."id" AND b."status" = 'PENDING'
          AND (b."createdAt" + (s."pendingTtlMin" || ' minutes')::interval < now()
               OR b."startsAt" - (s."pendingCloseBeforeMin" || ' minutes')::interval < now())
        RETURNING b."id", b."customerId", b."salonId", b."startsAt", sv."name" AS "serviceName", sv."nameEn" AS "serviceNameEn"`
    );
  } catch (e) {
    console.error("[dispatch] expire", e instanceof Error ? e.message : e);
    return 0;
  }
  for (const row of rows.slice(0, 25)) {
    const salon = await db.salon.findUnique({ where: { id: row.salonId }, select: { name: true, nameEn: true, timezone: true } });
    const data = {
      service: row.serviceName,
      serviceEn: row.serviceNameEn ?? row.serviceName,
      salon: salon?.name ?? "",
      salonEn: salon?.nameEn ?? salon?.name ?? "",
      startsAt: row.startsAt,
      tz: salon?.timezone ?? "Africa/Cairo",
      bookingId: row.id,
    };
    await notify(row.customerId, "BOOKING_EXPIRED", data).catch(() => null);
    await notifySalonOwner(row.salonId, "BOOKING_REQUEST_EXPIRED", { ...data, customer: "العميلة" }).catch(() => null);
  }
  return rows.length;
}

/**
 * A confirmed appointment whose time passed, that nobody answered.
 *
 * The salon is asked, on the day and again in "فات ميعادها", whether the client came or
 * did not show: that answer is what writes the stamp, the commission or the no-show. When
 * no answer comes for a whole day the booking closes itself into a neutral state — not
 * completed, no stamp, no commission, and no blame on either side — so a visit nobody
 * confirmed stops being an open question that holds a slot's story forever.
 *
 * The salon is not told about the close: it can see the state on the booking, and a daily
 * nag about a day that is already over is noise, not information.
 */
async function closeUnansweredVisits(): Promise<number> {
  let rows: { id: string; customerId: string; salonId: string; startsAt: Date }[] = [];
  try {
    rows = await db.$queryRawUnsafe(
      `UPDATE "Booking" AS b
          SET "status" = 'UNRESOLVED'
        WHERE b."status" = 'CONFIRMED'
          AND b."startsAt" + (b."durationMin" || ' minutes')::interval + interval '24 hours' < now()
        RETURNING b."id", b."customerId", b."salonId", b."startsAt"`
    );
  } catch (e) {
    console.error("[dispatch] close unanswered visits", e instanceof Error ? e.message : e);
    return 0;
  }
  // the platform closed it, so the log says so with no person's name on it
  for (const row of rows) {
    await audit({
      action: "BOOKING_UNRESOLVED",
      targetType: "Booking",
      targetId: row.id,
      detail: `${longDateIn(row.startsAt, "ar", "Africa/Cairo")} · محدش سجل حضور ولا غياب خلال ٢٤ ساعة`,
      actor: null,
    });
  }
  return rows.length;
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
