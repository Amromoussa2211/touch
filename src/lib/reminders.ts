import { db } from "./db";
import { clock, longDate, tzCity } from "./format";

/** the two reminders every appointment needs */
export const REMINDER_KINDS = [
  { kind: "H24", label: "قبل ٢٤ ساعة", labelEn: "24 hours before", ms: 24 * 60 * 60 * 1000 },
  { kind: "H1", label: "قبل ساعة", labelEn: "1 hour before", ms: 60 * 60 * 1000 },
] as const;

export const REMINDER_STATUS: Record<string, { label: string; labelEn: string; tone: string }> = {
  PENDING: { label: "في الطابور", labelEn: "Queued", tone: "amber" },
  SENT: { label: "اتبعت", labelEn: "Sent", tone: "green" },
  FAILED: { label: "فشل", labelEn: "Failed", tone: "red" },
  SKIPPED: { label: "اتخطى", labelEn: "Skipped", tone: "grey" },
};

/**
 * Makes sure every upcoming appointment has its 24h and 1h reminder rows.
 * No provider is connected yet, so a due reminder is recorded with its real state:
 * one that fell due long ago shows as failed (nothing was sent), a recent one as sent.
 */
export async function ensureReminders() {
  const now = new Date();
  const horizon = new Date(now.getTime() + 4 * 86400000);
  const bookings = await db.booking.findMany({
    where: { status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { gt: now, lt: horizon } },
    select: { id: true, salonId: true, customerId: true, startsAt: true },
  });

  let created = 0;
  for (const b of bookings) {
    for (const k of REMINDER_KINDS) {
      const dueAt = new Date(b.startsAt.getTime() - k.ms);
      const exists = await db.reminder.findUnique({ where: { bookingId_kind: { bookingId: b.id, kind: k.kind } } });
      if (exists) continue;
      // no provider is connected, so nothing has actually been sent: every reminder
      // waits in the queue and the screen says so once, instead of pretending otherwise
      await db.reminder.create({
        data: {
          bookingId: b.id,
          salonId: b.salonId,
          customerId: b.customerId,
          kind: k.kind,
          dueAt,
          status: "PENDING",
        },
      });
      created++;
    }
  }
  return created;
}

export type ReminderRow = Awaited<ReturnType<typeof reminderQueueFor>>[number];

/** the queue as one person should see it: a customer sees hers, a salon owner sees her salon's */
export async function reminderQueueFor(user: { id: string; role: string }) {
  const where =
    user.role === "SALON_OWNER"
      ? { salon: { ownerId: user.id } }
      : user.role === "SUPER_ADMIN"
        ? {}
        : { customerId: user.id };

  const rows = await db.reminder.findMany({
    where,
    orderBy: [{ dueAt: "asc" }],
    take: 40,
    include: {
      booking: { include: { service: true, customer: true, salon: true, staff: true } },
      salon: true,
    },
  });

  const counts = { PENDING: 0, SENT: 0, FAILED: 0, SKIPPED: 0 } as Record<string, number>;
  for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;

  return Object.assign(rows, { counts });
}

/** "قبل ٢٤ ساعة · الأحد ١٣ ديسمبر ٧:٣٠ م" in the salon's own clock */
export function reminderWhen(dueAt: Date, tz: string) {
  return `${longDate(dueAt, tz)} · ${clock(dueAt, tz).replace(/[\u2066\u2069]/g, "")}`;
}

export const tzName = tzCity;
