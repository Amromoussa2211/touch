# Touch: demo source

Next.js (App Router) + TypeScript + Tailwind + Prisma/Postgres. Arabic-first, RTL, PWA shell.
`README.md` is the full description; this file is the short version for running the demo build.

## Run it locally

```bash
npm install
cp .env.example .env          # defaults point at the local Postgres on 5433
npm run setup                 # starts Postgres, pushes the schema, applies the booking
                              # constraint (prisma/sql/booking_slot_unique.sql), then seeds
npm run build && npm start -- -p 3100
```

`npm run setup` = `scripts/db.sh start` + `prisma db push --force-reset` + `npm run db:constraints` + `prisma/seed.ts`.
The schema file is the source of truth: the database is built with `prisma db push`, and there is no
migrations folder in the repo.

## Demo logins (no password: a login code is shown on screen)

There is no WhatsApp/SMS provider wired, so the login screen shows the code it "sent" in a banner
labelled **كود ديمو** (demo code). Read the six digits from that banner and type them in. The code is
random per request, expires in 5 minutes, and a phone can ask for three codes per 15 minutes.

| Who | Phone |
|---|---|
| Super admin | `01000000001` |
| Salon owner (ليلى بيوتي) | `01000000002` |
| Individual stylist (نور الهدى) | `01122334455` |
| Customer (سلمى حسن) | `01000000003` |

The banner is switched off with `DEMO_OTP_BANNER=0`.

## What the seed builds

Every number below is printed by the seed itself when it finishes:

- 42 providers across Egypt / Saudi Arabia / the UAE / Cyprus: 10 named venues from the design
  screens plus the rest of the subscriber base, and individual stylists.
- 42 subscriptions at 499 EGP, so the platform's monthly figure is 20,958 EGP.
- 74 users, 2,344 bookings, 1,230 reviews, 1,014 ledger rows.
- Each venue has a 3 to 5 person team with photos, services, offers, subscriptions and invoices.
- 31 shop products and 4 shop orders.
- Commission lines exist for card payments only; cash pays no commission.

All of it is fixture data. No provider is real, no number is real, and nothing here is revenue.

## Seed safety gates

`prisma/seed.ts` refuses to write into a remote database unless `DEMO_PROJECT_REF` names the project
and `DEMO_SEED_CONFIRM=yes` is set. Locally (localhost or 127.0.0.1) it runs without either.

## Photos

Demo photos under `public/photos/` come from Wikimedia Commons, filtered to reusable licences when
they were fetched (that script was removed in the cleanup). Each folder has a `CREDITS.json` with the
source page, licence and author.
