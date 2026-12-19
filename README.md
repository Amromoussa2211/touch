# Touch · لمسة

A booking marketplace for beauty providers: salons, spas and independent stylists in Egypt, Saudi
Arabia, the UAE and Cyprus. One Next.js codebase, three sides: the customer app, the provider app and
the platform admin.

Arabic first. The interface is RTL, the copy lives in an Arabic-keyed dictionary, and every row that
has an English twin falls back to Arabic when the twin is missing. Installable as a PWA.

> **Demo data.** Everything in the seed (subscriptions, the 20,958 EGP monthly figure, invoices,
> commissions, reviews, shop orders) is generated fixture data, not real revenue. No payment provider
> is connected and no WhatsApp or SMS message is actually sent. See `docs/RELEASE-GATES.md` before
> deploying anywhere.

## What it does

A customer searches by service, area or map, opens a provider card, books a slot and gets a WhatsApp
message with the booking ready to send. The provider confirms or declines, marks the visit as attended
or a no-show, records the payment and keeps a file on the customer. The platform admin manages
providers, subscriptions, invoices, the commission ledger and users.

There is also a spin-the-wheel screen (`/spin`): the customer spins a wheel whose segments are the
service categories that exist in the catalogue right now, and Continue opens that category in the
normal search listing. It is a way in, not an offer: no discounts, no codes, nothing that expires.

**The customer pays the provider in full, on site.** Touch never takes or holds customer money.

## Roles

| Role | Routes | What they do |
|---|---|---|
| Customer | `/`, `/spin`, `/search`, `/map`, `/salon/[slug]`, `/bookings`, `/favorites`, `/reviews`, `/account`, `/shop`, `/cart`, `/checkout`, `/orders` | Sign up with a phone number and a login code, find a provider, book, cancel up to two hours before, collect loyalty stamps, buy products, write a review after a completed visit |
| Provider (salon, spa or independent stylist) | `/owner`, `/owner/card`, `/owner/customers`, `/owner/offers`, `/owner/products`, `/owner/orders`, `/owner/subscription` | Today / upcoming / done, new requests, attendance, cash and card payments with a WhatsApp receipt, the salon card, services, offers, team, products, customer notes, subscription and invoices |
| Platform admin | `/admin`, `/admin/salons`, `/admin/users`, `/admin/requests`, `/admin/commissions`, `/admin/invoices`, `/admin/revenue`, `/admin/products`, `/admin/orders`, `/admin/model` | Providers and subscribers, stylist requests, subscription state, suspension, invoices, commission ledger, revenue, products and orders, users and roles |
| Public | `/landing`, `/join`, `/welcome` | Marketing page, provider sign-up, onboarding |

Reviews are written after a completed visit only: `/reviews` and the provider page show the live
rating and count computed from the reviews table, not a stored counter.

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 15 App Router, React 19, TypeScript |
| Styling | Tailwind CSS 4 with design tokens in `src/app/globals.css`, each token with a dark twin |
| Data | Postgres with Prisma 6 (`prisma/schema.prisma`) |
| Server | Server actions instead of an API layer; one route handler for uploads |
| Session | HMAC-signed cookie (`touch_session`), `SESSION_SECRET` |
| Map | Leaflet for the map and the address picker |
| PWA | `public/manifest.webmanifest`, icons, `public/sw.js` |

Deliberately absent: a client state library, a REST or GraphQL layer, and a component library.

## Run it locally

```bash
npm install
cp .env.example .env        # the defaults point at a local Postgres on 5433
npm run setup               # start Postgres, push the schema, apply the booking constraint, seed
npm run build && npm start -- -p 3100
```

`npm run setup` runs `scripts/db.sh start`, `prisma db push --force-reset`,
`npm run db:constraints` (the unique index in `prisma/sql/booking_slot_unique.sql`) and
`prisma/seed.ts`. `prisma/schema.prisma` is the source of truth: a database is built with
`prisma db push`, and the repo carries no migrations folder.

The booking index is also applied on every deploy, not by hand: Vercel runs the `vercel-build` script,
which executes `scripts/ensure-constraints.mjs` against `DIRECT_URL` (or `DATABASE_URL`) before
`next build` and fails the deploy if the partial unique index is not there afterwards. `prisma db push`
does not know about an index the schema cannot express, which is why it is re-applied this way.

To use another Postgres or Supabase instead: set `DATABASE_URL` (pooled, port 6543) and `DIRECT_URL`
(direct, port 5432) in `.env`, then `npx prisma db push && npm run db:seed`.

Node 20 or newer.

## Environment variables

`.env.example` lists every name with no secret values. Nothing here is required to run the demo
locally beyond the two database URLs and a session secret.

| Variable | Purpose |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | Postgres connection strings (pooled for the app, direct for schema pushes and the booking index) |
| `SESSION_SECRET` | Signs the session cookie. Use a long random string in production |
| — | The demo password gate was removed on 14 Dec 2026 at Amr's request, before launch: the site is public, and every private screen keeps its own sign-in check (`/admin` and `/owner` layouts, the API routes) |
| `DEMO_OTP_BANNER` | Shows the login code on screen in the demo. `0` switches it off |
| `OTP_LENGTH`, `OTP_TTL_MIN`, `OTP_MAX_SENDS`, `OTP_SEND_WINDOW_MIN`, `OTP_MAX_ATTEMPTS` | Login code rules |
| `NEXT_PUBLIC_I18N_READY`, `NEXT_PUBLIC_APP_VERSION` | Language switch and build label |
| `UPLOAD_DIR` | Where uploaded photos are written (local disk by default) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET` | Optional blob storage for uploads instead of local disk |
| `SALON_SUB_PRICE`, `INDIVIDUAL_SUB_PRICE`, `SALON_COMMISSION_RATE`, `INDIVIDUAL_COMMISSION_RATE`, `COMMISSION_ON_CASH` | Money rules, in piasters and fractions |
| `LOYALTY_STAMPS`, `LOYALTY_REWARD` | Loyalty card rules |
| `INDIVIDUAL_SERVICE_PLACE`, `INDIVIDUAL_TRAVEL_MIN` | Where an independent stylist works and how long travel takes |
| `DEMO_PROJECT_REF`, `DEMO_SEED_CONFIRM` | Safety gates: the seed refuses to write fixtures into a remote database unless both name the demo project and confirm |

## Demo logins

No password. The login screen asks for a phone number, and because no SMS or WhatsApp provider is
wired the code appears in a banner labelled **كود ديمو**. The code is random per request, expires in
five minutes, and a phone can ask for three codes per fifteen minutes.

| Role | Phone | Lands on |
|---|---|---|
| Super admin | `01000000001` | `/admin` |
| Salon owner (صالون ليلى بيوتي) | `01000000002` | `/owner` |
| Independent stylist (نور الهدى) | `01122334455` | `/owner` |
| Customer (سلمى حسن) | `01000000003` | `/` |

Any other number creates a new customer account. All numbers in the seed are fictional.

## Money model

Every number in this section is a **setting**, not a constant: it lives in
`src/lib/money-settings.ts` (defaults, ranges, labels) and can be changed at runtime from
`/admin/settings` by a super admin, which writes a `Setting` row and an audit entry saying who
changed it, when, and from what. The screens print the number they read, so a change cannot
leave a screen behind. Money already recorded (a `LedgerEntry` line, a `Payment`) keeps the
amount it was written with.


- The customer pays the **full service price to the provider, on site**: cash, or card on the
  provider's own machine.
- The provider pays the platform two separate things: a **flat monthly subscription** (499 EGP for a
  salon, nothing for an independent stylist) and a **5% commission on card bookings**. Cash bookings
  carry no commission unless `COMMISSION_ON_CASH=1`.
- Each is its own row in `LedgerEntry`. They are never summed onto one booking, and the commission is
  never deducted from the service price.
- Money is stored in integer piasters, so a 17.5 EGP commission on a 350 EGP booking is exact.

## Repository layout

```
src/app/            routes and server actions (customer, /owner, /admin, /landing, /shop)
src/components/     design components: cards, the flip card, navigation, icons
src/lib/            db, session, money, i18n and dictionary, queries, WhatsApp text, per-area actions
prisma/             schema.prisma, seed and its data files, SQL constraints
public/             icons, fonts, manifest, service worker, photos (credits alongside)
scripts/            the local database helper (db.sh) and the booking-index script
docs/               architecture and file map, release gates, i18n status, screenshots
```

`docs/architecture.md` is the long version: how a request flows, auth and roles, the data model, the
review flow, deployment order, and a file-by-file map of `src/lib` and the routes.

## Checks

```bash
npm run build              # type check and build
npx tsc --noEmit           # types only, no build output
npm run db:constraints     # re-apply the booking index to the local database
```

The Puppeteer verification scripts (`verify.mjs`, `verify3.mjs`, `verify5.mts`), the i18n scanner
(`scan-i18n.mjs`) and the preflight check (`preflight.mjs`) were removed in the cleanup PR. Nothing in
`scripts/` runs against a running server now: `scripts/db.sh` is the local database helper, and the
checks that remain are the build, the type check and the index script above.

## What is deliberately not built

- **No WhatsApp or SMS provider.** The login code is shown on screen in demo mode, and booking
  messages open WhatsApp with pre-filled text instead of being sent by the server.
- **No payment provider.** Card and cash payments are recorded by the provider after the fact. There
  is no online checkout, no subscription billing and no payout flow.
- **No calendar sync.** Booking is a request; the provider confirms in the app, and nothing is written
  to Google Calendar or a salon's own system.
- **Web push is built but not configured.** `src/lib/push.ts` encrypts and signs a push per RFC 8291/8292
  with `node:crypto` (no dependency), the browser subscribes through `/api/push/subscribe`, and every
  notification row is queued the moment it is written. It stays silent until the deployment sets
  `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` and `NOTIFICATIONS_DISPATCH_SECRET`
  and something calls `/api/notifications/dispatch` on a schedule (a Vercel cron or any scheduler) for
  the reminders whose moment has come.
- **Uploads go to local disk** unless Supabase storage is configured, which will not survive a
  serverless deploy.
- **Translation is partial.** The infrastructure and the Arabic source are complete; English coverage
  is tracked in `docs/i18n-status.md`.
- **No automated test suite in CI.** The verification scripts were removed in the cleanup; the build and
  the type check are what run, and neither talks to a database.
- **The demo login is not production auth.** A real deployment needs an SMS or WhatsApp provider, rate
  limits backed by something other than the database, and a proper review of the session cookie.

## Photos

Demo photos under `public/photos/` come from Wikimedia Commons, filtered to reusable licences when
they were fetched. The fetch script was removed in the cleanup, so the photos that are in the repo are
the ones it produced. Each folder carries a `CREDITS.json` with the source page, licence and author for
every file.
