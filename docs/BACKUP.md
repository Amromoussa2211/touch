# Backup and restore — Touch

Written 17 Dec 2026, for the demo that is live now and for whoever runs it after.

## What holds the data

| Piece | Where it lives | Who can lose it |
|---|---|---|
| Bookings, salons, reviews, invoices, ledger, users, notifications | Postgres on Supabase (project ref `fhrunmqjwrpraxqglsgj`) | anyone with the service key; a bad migration; Supabase project deletion |
| Photos (salon covers, products, avatars) | Supabase Storage, bucket `uploads`, public bucket | the same |
| Code | GitHub `Amromoussa2211/touch`, and each Vercel deployment keeps its own build | a force-push |
| Secrets (`SESSION_SECRET`, service role key, VAPID keys, `SUPPORT_WHATSAPP`, `DIRECT_URL`, `DATABASE_URL`) | Vercel project environment variables, production | deleting an env var or the project |

The app never writes to disk in production: Vercel's filesystem is read-only, so every upload goes to the bucket. Locally it falls back to `public/uploads`, which is throwaway.

## What Supabase does on its own

- **Pro and above:** a daily physical backup, kept 7 days (Pro), 14 (Team), 30 (Enterprise). Point-in-time recovery is a paid add-on.
- **Free plan:** no automatic database backup. Supabase's own advice is to dump with the CLI or `pg_dump` on a schedule.
- **Storage objects are not in the database backup.** Supabase's docs say a database backup only carries the metadata; files deleted since the backup are not brought back.

So the database and the bucket are two separate backups, and neither is automatic on the free plan. Check the plan in the dashboard (Settings → Billing) before relying on anything above.

## Taking a backup by hand

Both connection strings are in Vercel (production) and in `.env.local` locally. Use `DIRECT_URL`, not the pooled `DATABASE_URL` — a dump through the pooler can be cut off mid-table.

```bash
# full database, custom format (smaller, restores with pg_restore, allows --clean)
pg_dump --no-owner --no-privileges --clean --if-exists -Fc \
  -d "$DIRECT_URL" -f "touch-$(date +%Y%m%d-%H%M).dump"

# or plain SQL, readable and restorable with psql
pg_dump --no-owner --no-privileges --clean --if-exists \
  -d "$DIRECT_URL" -f "touch-$(date +%Y%m%d-%H%M).sql"
```

Storage, one file per object, keeping the object path as the local path:

```bash
bucket=uploads
mkdir -p "storage-backup/$bucket"
# list every object (the API pages, so walk the prefixes the app writes)
curl -s -X POST "$NEXT_PUBLIC_SUPABASE_URL/storage/v1/object/list/$bucket" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" -H "Content-Type: application/json" \
  -d '{"prefix":"","limit":1000,"offset":0}' | jq -r '.[].name' > /tmp/objects.txt
while read -r name; do
  curl -s "$NEXT_PUBLIC_SUPABASE_URL/storage/v1/object/public/$bucket/$name" \
    -o "storage-backup/$bucket/$name"
done < /tmp/objects.txt
```

Keep the dumps off the machine that runs them (a private cloud folder or an encrypted drive). A backup that only exists on the laptop that also runs the app is not a backup.

### The export that was actually taken (17 Dec 2026, before the demo reset)

`pg_dump` could not run from the build sandbox: `DIRECT_URL` is a Vercel secret and reads as
`[SENSITIVE]` there, and `vercel env pull` will not decrypt it. What was taken instead is a full
row-level export through the Supabase REST API plus every object in the bucket:

- `touch-backup-20261217-2141/` — one `<Table>.json` per table (35 tables, 10,441 rows), `_manifest.json`
  with the row count per table, `_storage-manifest.json`, and `storage/<path>` with all 40 files (2.7 MB).
- `touch-backup-20261217-2141.zip` — the same folder, 2.9 MB.

It restores the data, not the DDL. The schema is in `prisma/schema.prisma` and is recreated by
`scripts/ensure-*.mjs` on every build, so code plus these rows rebuild the database. For a single
`.dump` file, run the `pg_dump` command above from a machine that holds the real `DIRECT_URL`.

## Restoring

**Code only (a bad deploy, data is fine).** Roll back the deployment in Vercel (Deployments → the last good one → Promote to Production), or redeploy an earlier commit. Nothing in the database needs touching.

**Data damaged, code fine.** Restore into the same project:

```bash
# custom format
pg_restore --no-owner --no-privileges --clean --if-exists -d "$DIRECT_URL" touch-YYYYMMDD-HHMM.dump
# plain SQL
psql -d "$DIRECT_URL" -f touch-YYYYMMDD-HHMM.sql
```

`--clean --if-exists` drops and recreates the objects in the dump, so anything created after the dump is removed. That is what you want for a full restore and never what you want for a partial one — for a single table, restore it into a scratch database and copy the rows across.

**Fresh project** (the current one was deleted or is unusable):

1. Create the Supabase project, take the new `DATABASE_URL` (pooled, port 6543) and `DIRECT_URL` (port 5432).
2. `pg_restore` the latest dump into it.
3. Create the `uploads` bucket (public) and upload the files back under their original paths — the URLs stored in the database point at `/storage/v1/object/public/uploads/<name>`, so paths must match exactly.
4. Update `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel, then redeploy.
5. The build runs `scripts/ensure-*-schema.mjs` first, so any table or column added since the dump is created on the way up; it never drops anything.

## The demo reset is not a restore

`scripts/reset-demo-data.mjs` wipes the demo data on purpose: 27 customer accounts, their bookings, payments, reviews, ledger rows, and resets stock. It is dry-run by default, prints what it would change, and only runs with `RESET_CONFIRM=wipe-demo-data --apply`. It brings the demo back to a clean slate, not to a past state — do not use it as a backup path.

## After any restore, check these

1. `https://touch-eight-orpin.vercel.app/` loads and the map shows salons.
2. Sign in as the super admin (`01000000001`) — the dashboard shows counts, not zeros.
3. One salon page opens with its services and hours.
4. One photo loads from the bucket (a broken image means the storage step was skipped).
5. A test booking confirms, then cancel it.

## What is still missing

- No scheduled backup runs anywhere. Until one does, a dump is a manual step someone has to remember.
- Storage has no automatic backup at all.
- No restore has been rehearsed end to end on this project. The first real restore should be tried against a scratch project, not production.

The cheapest fix for the first two: a Supabase Pro project (daily database backups included) plus a nightly job that copies the bucket into the same off-site folder.
