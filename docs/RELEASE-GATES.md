# Release gates — Touch

These gates sit between this repo and anything hosted. They are part of the brief, not polish.

| # | Gate | Status in this repo | What is still needed |
|---|---|---|---|
| 1 | Say plainly that phase 1 is a local seeded demo | README opens with it; the seed prints a `TOUCH DEMO FIXTURES` banner; every money number on the dashboards comes from seeded rows | Nothing code-side. Any preview description must carry the same sentence. |
| 2 | A hosted preview is private and access-protected from the first deploy | The gate was removed on 14 Dec 2026 at Amr's request, before launch: the site is public and the demo password is gone (`src/middleware.ts` now only redirects `/join`). Private screens stay private through their own checks - `/admin` and `/owner` redirect a signed-out visitor to `/welcome`, and every API route answers 401 without a session | This gate is deliberately waived for this demo by the owner. If a private preview is ever needed again, put HTTP Basic auth or Vercel Deployment Protection back in front of the alias; nothing in the app depends on it. |
| 3 | Use a dedicated Touch demo project under Amr's existing accounts; verify the project ref before migrating or seeding | `prisma/seed.ts` prints the target host and project ref and refuses anything but local Postgres or the ref named in `DEMO_PROJECT_REF`, and it requires `DEMO_SEED_CONFIRM=yes` for a remote database. The preflight script that used to sit in front of it was removed in the cleanup, so the seed is now the only gate | Amr (or main) supplies the demo project ref. No account is created, and nothing runs against his other projects. |
| 4 | If a protected preview is not available on his plan, stop at the local demo + screenshots | No public fallback exists in the repo, no paid add-on is referenced | If Deployment Protection is unavailable, the deliverable stays local + screenshots. No upgrade, no fee. |
| 5 | Before real salon/customer data: replace the fixed dev login, verify server-side role separation, bootstrap Amr as the real super admin | Role checks are server-side (`/owner` and `/admin` layouts re-read the session and redirect; every action re-derives the salon from the session); Amr is seeded as `SUPER_ADMIN` on his real number | The login code is no longer fixed: it is six random digits per request, valid five minutes, three sends per phone per fifteen minutes, five wrong tries, and it is shown on screen only because no SMS/WhatsApp sender is connected (`DEMO_OTP_BANNER=0` hides it). A real sender, and rate limits backed by something other than the database, are still needed before real users. Until then this is a demo. |
| 6 | No payments wired, none approved; keep real subscription collection separate from the demo ledger | No payment provider in the code; cash/card recording is manual; the subscription ledger is seeded fixtures | Real collection (provider, invoices, dunning) is a later phase and needs Amr's approval. |

| 7 | Before the repo goes public: scan the **whole git history** (not just the current files) plus videos and uploaded assets for real phone numbers, real addresses, database URLs with passwords, keys and any secret. `.env` and real admin details never enter the repo. Anything found in old commits is cleaned before publishing, not after | No secret is in the tree: only `.env.example` with placeholders is tracked, `.env` is ignored, uploaded photos and raw videos are ignored and untracked. The seed uses fictional names and sequential fake numbers. `git log -p --all` was scanned for phone patterns, `postgres://user:pass@`, `sk-…`, JWTs and private keys: only fake seed numbers and placeholder strings | History still contains 24 uploaded demo photos and three raw video files, committed before they were ignored. Before the repo is public, rewrite history (`git filter-repo --path public/uploads --path video --invert-paths`) and re-scan. The design-bundle photos under `public/photos/` also need a licence check before public distribution. |
| 8 | Before any real data: the home-service address is visible only to the customer who booked and to the approved stylist the booking is assigned to. No other customer, no other salon, no public screen, no API | It was proved 8/8 by `scripts/verify5.mts` before that script was removed in the cleanup: own booking and assigned stylist only, another customer blocked from `/booking/<id>` and from her own lists, another salon owner sees nothing, anonymous visitor redirected, public stylist page clean, no route handler returns bookings or addresses | The script is gone, so this must be re-proved by hand against the demo project after any change to booking, owner, customer or API routes. |
| 9 | Demo videos and screenshots use fictional people, numbers and addresses only | The seed's people, phones and addresses are invented; the video's address is a made-up Maadi street | Nothing code-side. Keep it that way in every future recording. |

| 10 | Every phone number in the seed, the demo logins, the videos and the screenshots is obviously fake. The super-admin account must never carry Amr's real number | The demo logins are `01000000001` (super admin), `01000000002` (salon owner), `01000000003` (customer); the rest of the seed uses sequential invented numbers, and the WhatsApp numbers are invented too. README lists the same three | The tour video recorded before this change shows the old admin number on the login screen and must be re-recorded. History still contains the old numbers (see gate 7): rewrite history before the repo is public. Any future recording uses the fake logins only. |

## How to run the checks

```bash
npm run build                 # type check and build
npx tsc --noEmit              # types only
npm run db:constraints        # re-apply the booking index locally
```

The seed is what refuses the wrong database (`prisma/seed.ts`), and `scripts/check-db-access.mjs`
is what refuses an open one — see below. `preflight.mjs` and `verify5.mts` were removed in the
cleanup.

## Database access check

`scripts/check-db-access.mjs` is the check that keeps the database closed to the anon key.

On 22 Dec 2026 Supabase warned twice that the project's public schema was open, and it was
closed: RLS on for all 37 tables, every privilege revoked from `anon` and `authenticated`. The
app did not notice either way, because it reaches Postgres through Prisma as the owner and never
uses the anon key. That is exactly what makes a reopening easy to miss, so it is checked rather
than remembered.

What it **fails** on:

- any table in schema `public` with RLS off;
- any privilege held by `anon` or `authenticated` on a table, sequence or function in `public`.

What it **warns** about, because closing them is not a code change:

- **default privileges.** Supabase's `ALTER DEFAULT PRIVILEGES` still grants `anon` and
  `authenticated` everything on objects created from now on, so a table created tomorrow arrives
  open until RLS is turned on and its grants are revoked. Live state on 23 Dec 2026: 8 privileges
  on new tables, 3 on new sequences, 1 on new functions, for each of the two roles.
- **`PUBLIC` still holds `USAGE` on schema `public`**, the other half of the old default.
- objects owned by `supabase_admin` that still carry the old grants, when there are any.

```bash
node scripts/check-db-access.mjs     # or: npm run db:access
```

It connects with `DIRECT_URL`, falling back to `DATABASE_URL`, prints a short table of what it
found and exits non-zero on a failure. It is deliberately not wired into `vercel-build`: a red
check there would block a deploy, so it runs as its own step when you want it, by hand or in CI.

Remote (demo project) run looks like this:

```bash
DEMO_PROJECT_REF=<touch-demo-ref> DEMO_SEED_CONFIRM=yes \
DATABASE_URL=... DIRECT_URL=... npx prisma db push
DEMO_PROJECT_REF=<touch-demo-ref> DEMO_SEED_CONFIRM=yes npm run db:seed
```
