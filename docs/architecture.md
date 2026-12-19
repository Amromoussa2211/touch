# Touch: architecture and file map

**Touch (لمسة)** is a booking and shop app for beauty providers in Egypt, Saudi Arabia, the UAE and Cyprus.
It has three sides in one codebase: a customer app (find a salon or an independent stylist, book a slot,
buy products, keep a stamp card), an owner console (today's bookings, the salon card, services, offers,
team, products, subscription and invoices), and a platform console for the super admin (salons, stylist
approvals, orders, invoices, commission ledger, revenue).

Two commercial rules shape the whole design:

* **The customer pays the provider on site.** Touch never takes customer money. There is no card form
  anywhere in the customer flow.
* **Touch earns 499 EGP per salon per month plus 5% commission on card payments only.** Cash carries no
  commission. Subscription and commission are always two separate ledger lines and are never summed onto
  a booking.

The demo is Arabic-first and RTL, with a full English mode, light and dark themes, and a seeded dataset
(42 providers plus 4 individual stylists, teams, services, offers, reviews, ~2.3k bookings and the ledger).

---

## 1. Stack and why

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript | One deployable for both the customer app and the consoles; server components keep the data reads on the server, so pages ship almost no JavaScript and the phone-first screens stay fast. |
| Styling | Tailwind CSS v4 | The design is a fixed 390px-wide phone layout with a small set of semantic tokens (`bg-card`, `text-muted`, `grad-rose`, `bg-blush`, …) that also have dark twins, so a theme is a token swap, not a second stylesheet. |
| Database | PostgreSQL + Prisma 6 | Relational data with real constraints: a booking slot is unique per stylist, a reminder is unique per booking and kind, a review is unique per booking. Prisma keeps the schema as the single source of truth (`prisma db push`). |
| Mutations | Server Actions (`"use server"`) | Booking, offers, payments, reviews, favourites all post to a server function with a form, so there is no hand-written API layer and no client-side fetch code to get out of sync with the schema. |
| Auth | Phone + one-time code, signed cookie | No passwords. The code is stored in `OtpCode`, and the session is an HMAC-signed cookie (`touch_session`). |
| Maps | Leaflet | Address picker for home-service bookings, plus a map view of providers. |
| Media | Local upload route | `src/app/api/uploads` writes product and avatar images; the live demo keeps them out of the zip. |
| PWA | Manifest + splash shell | The app is meant to be installable; the manifest and splash exist, though installability was never verified on a physical device. |

Deliberate omissions: no client state library, no REST/GraphQL layer (server actions cover it), no CSS-in-JS,
no component library, no ORM second-guessing (the Prisma schema is the model).

---

## 2. Repository layout

```
touch/
├── prisma/            schema.prisma (source of truth), seed scripts and their data files, the SQL constraint
├── src/app/           every route: customer app, owner console, admin console, auth, API
├── src/components/    shared UI: nav, cards, forms, i18n helpers, icons
├── src/lib/           all server logic: queries, server actions, session, i18n, money, formatting
├── public/            static photos, icons, manifest
├── scripts/           the local database helper (db.sh) and the booking-index script
├── docs/              design notes produced during the build
├── README.md          the build's own notes
└── README-DEMO.md     how to run the demo, demo logins, what the seed creates
```

---

## 3. How a request flows

A page render:

1. **Route**: `src/app/<route>/page.tsx` is an async server component. It reads the session cookie
   (`currentUser()`), the language cookie (`getLocale()`), and any `searchParams`.
2. **Data**: it calls a query from `src/lib/queries.ts` (`getSalon`, `listSalons`, `customerBookings`,
   `ownerSalon`, `reviewStats`, …). Queries own the Prisma `include` shapes, so the same provider object
   is used by the search card, the map and the profile page.
3. **Localisation**: `localized(row, isEnglish)` swaps Arabic columns for their English twins
   (`nameEn`, `districtEn`, `titleEn`, …) and leaves the Arabic in place when the English column is empty.
   `reviewStats()` then overwrites the stored `rating`/`reviewCount` with live aggregates.
4. **Render**: the component tree renders with `T` (translate an Arabic string to the reader's language),
   `Rate`, `Price`, `DateBadge`, `Clock`, `LongDate` (`src/components/l10n.tsx`) so no screen formats a
   number, a price or a date by hand.

A mutation:

1. A `<form action={serverAction}>` posts to a function in `src/lib/*-actions.ts`.
2. The action re-reads the session and **re-checks authorisation and eligibility on the server**: never
   trusting what the form sent (see the review action below for the strictest example).
3. It writes through Prisma, then calls `revalidatePath()` for every screen that shows the changed data
   and `redirect()` to the next screen.

There is exactly one API route (`/api/uploads`) because file uploads need a multipart body; everything
else is a server action.

---

## 4. Auth, roles and access

* **Sign-in**: `/login` takes a phone, `/login/otp` takes the six digits. The code is random per request,
  expires in 5 minutes, allows three requests per phone per 15 minutes, and is recorded in `OtpCode`. With
  no SMS/WhatsApp provider connected, the code is shown on screen in a banner labelled **كود ديمو**; the
  banner is switched off with `DEMO_OTP_BANNER=0`.
* **Session**: `src/lib/session.ts` stores `{userId, role, name, phone}` as base64 JSON plus an
  HMAC-SHA256 signature in an `httpOnly`, `sameSite=lax` cookie (`touch_session`, 30 days, `secure` in
  production). `currentUser()` reloads the row from the database, so a role change takes effect at once.
  `SESSION_SECRET` must be set in production: `src/lib/session.ts` throws on startup rather than fall
  back to a dev string, and refuses a value shorter than 32 characters. Outside production an unset
  secret still falls back so `npm run dev` needs no setup.
* **Roles**: `SUPER_ADMIN`, `SALON_OWNER`, `CUSTOMER` (`Role` enum). Each console layout redirects a
  signed-out visitor to `/welcome` and a wrong-role visitor to their own home (`homeFor(role)`).
* **Ownership checks**: every owner action resolves the salon from the session (`ownerSalon(user.id)`), so
  a salon id in the form can never widen access; the admin console is the only place a form may carry a
  salon id, and it is checked against the admin role.
* **Public site, private screens**: there is no site-wide gate. The demo password gate that used to sit in
  `src/middleware.ts` was removed on 14 Dec 2026 at Amr's request, before launch, so the landing page and the
  customer app are reachable by anyone. Privacy rests on the checks above: a signed-out visitor to `/admin`,
  `/owner`, `/bookings`, `/orders` or a salon page is redirected to `/welcome`, and each API route answers 401
  without a session. `src/middleware.ts` now only redirects `/join` to `/join/stylist`.

---

## 5. Language, RTL and bidi

* **The Arabic string is the key.** `src/lib/dictionary.ts` maps each Arabic UI string to its English
  copy. `translate(locale, "الحجوزات")` returns the English when the reader is in English and the Arabic
  otherwise, so a missing entry degrades to Arabic instead of an empty label. `<T ar="…" />` is the
  component form used inside JSX.
* **Data has twins, not translations.** English copy of a provider, service, staff member or offer lives in
  `*En` columns and is read through `pick()`/`localized()` with the Arabic as the fallback.
* **Direction**: `dirOf(locale)` sets `rtl`/`ltr` on the shell; the locale lives in the `touch_locale`
  cookie. `NEXT_PUBLIC_I18N_READY=1` is the switch that turns English on at all, so a half-translated build
  cannot leak out.
* **Bidi rules learned the hard way**: an Arabic word inside an English sentence must be isolated
  (`<bdi>`), and each date gets its own line, or the browser reorders the whole row. Names, staff names and
  districts inside English rows are all wrapped this way.

---

## 6. Data model

Money is stored as **integer piasters** (`Int`), never floats; `src/lib/money.ts` formats it.

**People and access**

| Model | Purpose |
| --- | --- |
| `User` | One row per person: phone (unique), name, `role`, optional avatar, `isVip`, `clientRating`. Relations fan out to bookings, reviews, loyalty, notes, OTPs, favourites, cart, orders, and (for owners) the salon. |
| `OtpCode` | Login codes: code, attempts, expiry, consumed flag. |
| `Salon` | **The provider.** One table for salons, spas and independent stylists, told apart by `type` (`SALON` / `SPA` / `INDIVIDUAL`) and `status` (`PENDING` / `APPROVED` / `REJECTED`). Holds identity (`slug`, `name`, `nameEn`), place (`district`, `country`, `city`, `lat/lng`, `timezone`, `currency`), presentation (photos, `bio`, `specialties`, `tagline`), commercial fields (`rating`, `reviewCount`, `priceFrom`), contact (`whatsapp`, `phone`) and the owner link. |
| `StaffMember` | A person on a provider's team (`name`, `nameEn`, `title`, `titleEn`, `rating`, photo). Bookings can be pinned to a staff member. |
| `SalonSubscription`, `Invoice` | 499 EGP/month plan state per provider and the invoices behind it. |

**Catalogue**

| Model | Purpose |
| --- | --- |
| `Service` | A bookable service: `name`/`nameEn`, `durationMin`, `price` (piasters), category, `isActive`, `isPopular`. |
| `Offer` | A promotion shown on the card and the profile: `title`, `subtitle`, `badge` plus `titleEn`, `subtitleEn`, `badgeEn` (all nullable, Arabic fallback), `isActive`, `sortOrder`. |
| `Product`, `Cart`, `CartItem`, `Order`, `OrderItem` | The shop: products per provider, a single cart per customer, orders with fulfilment and status. |

**Booking and money**

| Model | Purpose |
| --- | --- |
| `Booking` | One visit: provider, customer, service, optional staff, `startsAt`, `durationMin`, `price`, `status` (`PENDING`/`CONFIRMED`/`COMPLETED`/`DECLINED`/`CANCELLED`/`NO_SHOW`/`UNRESOLVED`), the WhatsApp message text, optional home address, and `source` (`touch` when the customer booked it, `salon` when the salon recorded it itself). A partial unique index (`prisma/sql/booking_slot_unique.sql`) stops two bookings taking the same stylist slot; `scripts/ensure-constraints.mjs` re-applies it on every deploy (the `vercel-build` script), so it cannot be lost to a `prisma db push`. |
| `Payment` | How a visit was paid: `CASH` or `CARD`, amount, when, by whom. |
| `LedgerEntry` | Every platform money movement as its own line: `SUBSCRIPTION`, `COMMISSION`, `REFUND`, … Commission is written only for card payments. |
| `LoyaltyCard`, `LoyaltyRedemption` | The stamp card (10 stamps, one free service) and each redemption. |
| `Reminder` | Two rows per upcoming booking (24h and 1h). No provider is connected, so they sit in `PENDING` and the screen says so instead of pretending they were sent. |
| `CustomerNote` | Owner notes about a customer. |
| `Favorite` | Saved providers and products. |
| `Review` | `salonId`, `customerId`, `bookingId` (unique, nullable), `rating`, `text`, `textEn`, `createdAt`. |

---

## 7. The review flow, end to end

This is the newest slice of the app and it shows every layer in one path.

1. **Entry point**: `/bookings` lists upcoming visits and past ones. A past visit with no review renders a
   **قيّمي** button to `/bookings/[id]/review`; one that has a review renders an **اتقيّمت** pill.
2. **Form**: `src/app/bookings/[id]/review/page.tsx` loads the booking *scoped to the signed-in customer*
   (`findFirst({ where: { id, customerId } })`), shows the visit, a 1–5 star control and an optional text
   box (400 characters). If the visit is not finished, cancelled, or already rated, the form is replaced by
   the matching explanation.
3. **Server action**: `src/lib/review-actions.ts#createReview` re-checks everything server-side:
   the booking belongs to the signed-in customer; it ended (status `COMPLETED` or its start time has
   passed); it is not `CANCELLED`/`DECLINED`/`NO_SHOW`; it has no review yet; the rating is 1–5. The
   unique index on `Review.bookingId` is the second lock against a double submit.
4. **Write and counters**: the review is created, then `syncSalonStats(salonId)` recomputes the provider's
   average rating and count from the table and writes them back to `Salon.rating` / `Salon.reviewCount`.
5. **Revalidate**: the provider page, its full review list, `/bookings` and `/reviews` are revalidated, and
   the customer lands on `/salon/[slug]#reviews` with her review at the top.
6. **Reads**: `reviewStats(ids)` groups the reviews table by provider and returns `count` and `avg`, and
   `getSalon`, `listSalons` and `ownerSalon` overwrite the stored columns with those live numbers before
   rendering. The stored columns are therefore a cache that is written on every change, never a second
   source of truth on screen.
7. **Full list**: the "شوفي كل التقييمات" control on the provider page opens
   `/salon/[slug]/reviews`, which pages through every review newest-first, 20 at a time.
8. **My reviews**: `/reviews` (linked from the account screen) lists what the customer wrote, newest first.

---

## 7b. The end of a visit

A confirmed appointment used to belong to nobody once its time passed: nothing closed it, so it never
earned a stamp, a commission or a review, and it sat in "فات ميعادها" forever.

1. **The question.** From the moment the slot passes, the salon is asked the same question in two places -
   the booking card in today's list and the "فات ميعادها" list: **حضرت** (attended) or **مجتش** (no-show).
   `markAttended` / `markNoShow` in `src/lib/owner-actions.ts` refuse a booking that is not `CONFIRMED`
   (or `PENDING`) and one whose time has not come yet.
2. **Attended leads to the money.** `markAttended` sets `COMPLETED` and lands on
   `/owner/customers/[id]/pay?booking=[id]`, the screen that already knows how to record the payment.
   `settleVisit` writes the payment, the booking state, the stamp and the commission line in one
   transaction, and both the pay screen and a manual booking go through it: one arithmetic, two doors.
3. **Silence closes itself.** `closeUnansweredVisits` in `src/lib/dispatch.ts` runs with the dispatcher:
   a `CONFIRMED` booking whose appointment ended more than 24 hours ago becomes `UNRESOLVED` - not
   completed, no stamp, no commission, no blame on either side, and one `BOOKING_UNRESOLVED` audit row
   with no actor. A review needs `COMPLETED`, so the customer is never asked to rate a visit nobody
   confirmed; both sides see the neutral state instead of a green check.
4. **The salon's own bookings.** `/owner/new-booking` records a phone call or a walk-in: name, phone,
   service, staff, date and time, and whether the money was taken (not yet, cash, or card).
   `addManualBooking` writes a normal booking with `source: "salon"`, so it holds its slot, appears in
   both lists, and earns the stamp and the commission like any other. Two rules differ from the customer
   flow: it cannot be placed in the past, and the two-hour lead does not apply - that lead exists because
   a request the salon cannot answer is one the dispatcher will cancel, and a visit the salon is recording
   itself was never waiting for an answer. Ten minutes of slack are allowed so a form being filled in
   right now still submits. The number is stored in the form the login screen reads (`normalizePhone`),
   and a number that belongs to a salon or stylist account is refused.
5. **Audit.** Every one of these writes the app's audit row: `BOOKING_ATTENDED`, `BOOKING_NO_SHOW`,
   `BOOKING_UNRESOLVED`, `BOOKING_MANUAL`, and `PAYMENT_RECORDED` for the money.

**Existing rows.** The state is a new enum value, so the schema change is one idempotent
`ALTER TYPE ... ADD VALUE IF NOT EXISTS` in `scripts/ensure-phase6-schema.mjs`. Moving bookings that are
already stuck into it is a data statement, not a schema change: it is handed to the owner to run, never
run by the deploy.

---

## 8. Money and ledger rules in code

* Every money number (commission, subscription, trial, gateway fee, delivery, expedite) is a
  setting in `src/lib/money-settings.ts`, overridable at runtime from `/admin/settings` and
  audited on every change; nothing else in the app holds one.
* Prices and amounts are integer piasters; `formatEGP`/`Price` render them.
* A booking's price is the service price; the platform never adds anything to it.
* `Payment` records `CASH` or `CARD`. On card, a `COMMISSION` ledger line of 5% is written; on cash, no
  commission line is written at all. The admin dashboard shows subscriptions and commissions as two
  separate numbers and sums them only as "platform revenue".
* Subscription invoices are their own ledger lines (`SUBSCRIPTION`), per provider, per month.
* The owner "record a payment" screen writes the payment and, when the card rule applies, the commission
  line in one transaction; the customer-facing copy states that the salon is paid on site.

---

## 9. Deploy, environment and data patches

**Target**: Vercel (Next.js build) plus a hosted Postgres (Supabase). The live demo runs on Vercel with
Deployment Protection on and the app's own basic-auth middleware behind it.

**Environment variables**

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string used by Prisma. |
| `SESSION_SECRET` | HMAC key for the session cookie. Required in production. |
| `DEMO_OTP_BANNER` | `0` hides the demo login code banner. |
| `NEXT_PUBLIC_I18N_READY` | `1` enables the English mode. |

**Deploy order**

1. Unzip the artifact over the project.
2. `npx prisma db push --accept-data-loss` (the flag is needed only for unique constraints being added; the
   schema is the source of truth and there are no migration files in the deploy path).
3. `npx prisma generate` (or rely on a `postinstall` script, see gaps).
4. The idempotent data patches, each with `--dry-run` first:
   `prisma/patch-portraits.ts`, `prisma/patch-phone-numbers.ts`, `prisma/patch-english-names.ts`.

The patches exist because **the live database can never be re-seeded**: every seed-data fix also ships as a
targeted patch that inserts nothing and deletes nothing, and is safe to run twice.

**Demo data safety**: every phone number in the demo lives in the `01000000xxxx` block, and
`src/lib/whatsapp.ts` refuses to build a `wa.me` or `tel:` link to anything outside that block: it falls back
to the demo support number instead. A future import cannot send a visitor to a real person.

---

## 10. File map

### Server logic: `src/lib/`

| File | What it owns |
| --- | --- |
| `db.ts` | The single Prisma client instance. |
| `session.ts` | Session cookie: encode, sign, verify, `currentUser()`, `homeFor(role)`. |
| `auth-actions.ts` | Request a login code, verify it, set the session, set the name, sign out. |
| `queries.ts` | Every read shape used by pages: `getSalon`, `listSalons`, `customerBookings`, `ownerSalon`, `ownerToday`, `customerLoyalty`, `reviewStats`, `localized`, `providerStats`. |
| `review-actions.ts` | `createReview` (eligibility + write) and `syncSalonStats`. |
| `booking-actions.ts` | Create a booking (slot claim in a transaction), cancel, status changes, the WhatsApp message. |
| `offer-actions.ts` | Create, update, hide and delete a provider's offers. |
| `service-actions.ts`, `shop-actions.ts` | Service and product CRUD. |
| `owner-actions.ts`, `admin-actions.ts`, `admin-crud.ts`, `stylist-actions.ts` | Owner console actions, admin console actions, and the stylist approval pipeline. |
| `customer-actions.ts`, `loyalty-actions.ts` | Favourites and the stamp card. |
| `reminders.ts` | Builds the reminder queue for an appointment and the per-role queue view. |
| `dictionary.ts` | Arabic → English for every UI string. |
| `i18n.ts`, `locale.ts`, `locale-actions.ts` | `translate`, `pick`, `dirOf`, the locale cookie and its action. |
| `money.ts`, `format.ts` | Piaster formatting, dates and clocks in a provider's timezone, phone formatting. |
| `whatsapp.ts` | Booking message text, the guarded `wa.me` / `tel:` link builders, the demo-number rule. |
| `config.ts`, `countries.ts`, `brand.ts`, `storage.ts` | App config, country/currency list, brand palettes, upload storage. |

### Components: `src/components/`

`nav.tsx` (the bottom tab bar and `Shell`), `ui.tsx` (`TopBar`, `Pill`, `Rate`, `Empty`, buttons),
`salon-card.tsx` and `salon-flip-card.tsx` (the provider card and its offers/contact face), `t.tsx` (the
`T` translate component), `l10n.tsx` (price, date, clock, badge renderers), `icons.tsx`, `splash.tsx`,
`theme-toggle.tsx`, `locale-switch.tsx`, plus the forms: `offer-form.tsx`, `product-form.tsx`,
`booking-form` (in its route), `location-picker.tsx`, `map-view.tsx`, `photo-gallery.tsx`,
`favorite-button.tsx`, `avatar-picker.tsx`, `search-field.tsx`.

### Routes: `src/app/`

| Area | Routes |
| --- | --- |
| Customer | `/` (home), `/search`, `/map`, `/salon/[slug]`, `/salon/[slug]/reviews`, `/salon/[slug]/book`, `/bookings`, `/bookings/[id]/review`, `/booking/[id]` (confirmation), `/favorites`, `/reviews`, `/account`, `/notifications` |
| Shop | `/shop`, `/shop/[id]`, `/cart`, `/checkout`, `/orders` |
| Auth and onboarding | `/welcome`, `/landing`, `/login`, `/login/otp`, `/login/name`, `/join/stylist`, `/join/stylist/status` |
| Owner console | `/owner` (today), `/owner/card`, `/owner/customers`, `/owner/customers/[id]`, `/owner/customers/[id]/pay`, `/owner/offers`, `/owner/offers/new`, `/owner/offers/[id]`, `/owner/products`, `/owner/products/[id]`, `/owner/products/new`, `/owner/orders`, `/owner/subscription`, `/reminders` |
| Admin console | `/admin`, `/admin/salons`, `/admin/salons/new`, `/admin/salons/[id]`, `/admin/requests` (stylist approvals), `/admin/orders`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/invoices`, `/admin/commissions`, `/admin/revenue`, `/admin/model`, `/admin/users` |
| Platform | `layout.tsx` (shell, fonts, theme), `globals.css` (tokens and dark twins), `api/uploads` (the only API route) |

### Data and operations

| File | What it does |
| --- | --- |
| `prisma/schema.prisma` | The data model; the source of truth for the database. |
| `prisma/seed.ts`, `seed-data.ts`, `seed-en.ts`, `seed-intl.ts`, `seed-photos.ts`, `seed-shop.ts` | The demo dataset: providers, teams, services, offers, reviews, bookings, ledger, shop. |
| `prisma/patch-*.ts` | Idempotent patches for a live database that cannot be re-seeded. |
| `prisma/sql/booking_slot_unique.sql` | The partial unique index that stops a double-booked stylist slot. |
| `scripts/db.sh` | Start/stop the local Postgres on port 5433. |
| `scripts/*.mjs`, `*.mts` | Puppeteer verification scripts (screenshots, English sweep, dark audit) and the video recording/assembly tools. |

---

## 11. Known gaps and honest limits

* **No messaging provider.** Reminders sit in a queue with an honest label; nothing is actually sent.
  The WhatsApp buttons open the customer's own WhatsApp with a prefilled message.
* **No payment gateway.** Card payments are recorded as taken on the salon's own terminal; the app never
  charges anyone. The admin screen says so in a banner.
* **Reviews** are one per visit, and the average/count are computed on read; the stored columns are a cache
  written by `syncSalonStats`.
* **No automated test suite.** Verification is a set of Puppeteer scripts plus a production build; there is
  no unit-test runner in the project.
* **PWA installability** was never verified on a physical device; treat it as "manifest and splash present".
* **The source is not in a public repository.** At the time of writing the project is a local git repository
  (`master`) with no remote configured, and no branch or tag has been pushed anywhere.
* `README-DEMO.md` still lists the demo phone numbers from an earlier seed; the current demo numbers are the
  `0100000xxxx` block used by the seed (`01000000001` admin, `01000001001` salon owner, `01000001011`
  stylist, `01000002001` customer).
