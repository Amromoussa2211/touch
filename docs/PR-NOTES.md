# Release: phase five, the booking fix, and the English pass

27 commits that are live on production (`touch-9m7n9yxd6`) but not yet on GitHub.
They are staged on this branch so the gap can be closed with one push and one PR.

## What is in it

- **Phase five.** Review and image moderation with a reason the person reads (review hidden keeps
  its row, the salon rating recomputes from visible reviews only, the author is told why); loyalty
  notifications on every paid visit; an audit log of every action that changes money, visibility or
  an account; a platform-wide bookings screen; error tracking that the error boundary and the help
  centre both write to, plus `docs/BACKUP.md`; a short help centre for customers and salons.
- **Booking fix.** Every stylist free in a slot is recorded on it (before, one arbitrary id meant
  choosing a stylist emptied the grid); the day the customer taps stays tapped; the picker covers 30
  days with a date field that jumps anywhere in the window; the empty state says which of four things
  happened (closed / past / full / that stylist is busy). Opening hours were also seeded for the 334
  salons that had none, derived from each salon's own closing time.
- **English pass.** 1,128 → 571 strings with no English entry, measured by `node scripts/scan-i18n.mjs`.
  The language switch stays off (`NEXT_PUBLIC_I18N_READY=0`) until the count is zero.

## Reviewer checklist

1. `npx tsc --noEmit` and `npx next build` pass; the Vercel preview is READY.
2. Any `prisma/schema.prisma` change ships with idempotent DDL in `scripts/ensure-*.mjs`, chained in
   `vercel-build`. Nothing runs `prisma db push` against production.
3. `src/lib/slots.ts`, `hours.ts`, `booking-actions.ts`: slot maths, staff assignment, the 30-day
   window, and that a cancelled or declined booking never holds a time.
4. Money paths record the payment, the commission and the invoice in one transaction.
5. `node scripts/scan-i18n.mjs --total` does not go up; every new string has a dictionary entry.
6. Files marked `"use server"` export async functions only.
7. Screenshots for every screen that changed.
