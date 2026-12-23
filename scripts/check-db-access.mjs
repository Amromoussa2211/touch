/**
 * The database is not reachable with the anon key, and this is what keeps it that way.
 *
 * On 2026-12-22 the public schema was closed: Row-Level Security was turned on for every
 * table and the anon and authenticated roles lost every privilege, after Supabase warned
 * twice that the database was open. Nothing in the app noticed, because the app reaches
 * Postgres through Prisma as the owner and never uses the anon key — which is exactly why
 * this can silently reopen and stay unnoticed:
 *
 *   - a new table created without RLS,
 *   - a demo database rebuilt from a script that predates the lockdown,
 *   - a migration that grants to anon again, or a default privilege that does it for every
 *     new table.
 *
 * So it is checked here rather than remembered. Run it by hand before a release, and let a
 * deploy check run it too:
 *
 *   node scripts/check-db-access.mjs
 *
 * It connects with DIRECT_URL (the unpooled connection Prisma migrations use), falling back
 * to DATABASE_URL. It prints a short table of what it found and exits non-zero when the
 * database is open again.
 *
 * Two leftovers are reported as warnings and not as failures, because closing them is not a
 * code change: objects created by supabase_admin still carry the old default grants, and
 * PUBLIC still holds USAGE on schema public.
 */
import { PrismaClient } from "@prisma/client";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("check-db-access: neither DIRECT_URL nor DATABASE_URL is set, so nothing was checked");
  process.exit(1);
}

const db = new PrismaClient({ datasourceUrl: url });

const OPEN_ROLES = ["anon", "authenticated"];
const failures = [];
const warnings = [];

const q = (sql) => db.$queryRawUnsafe(sql);

try {
  // one pass over the catalog: what exists, and who may touch it
  const [counts] = await q(`
    select
      (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r','p'))::int as tables,
      (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'S')::int as sequences,
      (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public')::int as functions
  `);

  // 1. every table in public carries RLS
  const withoutRls = await q(`
    select c.relname as name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity
    order by c.relname
  `);
  for (const row of withoutRls) failures.push({ what: `table ${row.name}`, why: "RLS is off" });

  // 2. anon and authenticated hold nothing on a table, sequence or function
  const grants = await q(`
    with objects as (
      select 'table' as kind, c.relname as name, c.relacl as acl
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r','p')
      union all
      select 'sequence', c.relname, c.relacl
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'S'
      union all
      select 'function', p.proname, p.proacl
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
    )
    select objects.kind, objects.name, a.grantee::regrole::text as grantee, a.privilege_type
    from objects, aclexplode(objects.acl) a
    where a.grantee::regrole::text in ('anon','authenticated')
    order by objects.kind, objects.name, grantee, a.privilege_type
  `);
  for (const g of grants) {
    failures.push({ what: `${g.kind} ${g.name}`, why: `${g.grantee} holds ${g.privilege_type}` });
  }

  // 3. nothing hands those privileges out again by default. A default privilege is not a
  //    grant on an object, so it is reported below rather than here - but it is the way a
  //    table created tomorrow arrives open without anybody granting anything.

  // ---- warnings: real, but not something this check can close ----

  // default privileges: the grant that will be applied to objects created from now on
  const defaults = await q(`
    select d.defaclobjtype as kind, a.grantee::regrole::text as grantee, count(*)::int as n
    from pg_default_acl d, aclexplode(d.defaclacl) a
    where (d.defaclnamespace = 0 or d.defaclnamespace = 'public'::regnamespace)
      and a.grantee::regrole::text in ('anon','authenticated')
    group by 1, 2
    order by 2, 1
  `);
  if (defaults.length) {
    const label = { r: "tables", S: "sequences", f: "functions" };
    const byRole = new Map();
    for (const d of defaults) {
      const list = byRole.get(d.grantee) ?? [];
      list.push(`${d.n} on new ${label[d.kind] ?? d.kind}`);
      byRole.set(d.grantee, list);
    }
    const parts = [...byRole.entries()].map(([role, list]) => `${role}: ${list.join(", ")}`);
    warnings.push(
      `default privileges are still granted in schema public (${parts.join("; ")}), so a table created from now on arrives open until RLS is on and its grants are revoked`,
    );
  }

  // objects created by supabase_admin (extensions and their helpers) keep the old grants
  const adminOwned = await q(`
    with objects as (
      select 'table' as kind, c.relname as name, c.relacl as acl, pg_get_userbyid(c.relowner) as owner
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r','p','S')
      union all
      select 'function', p.proname, p.proacl, pg_get_userbyid(p.proowner)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
    )
    select kind, name, owner, a.grantee::regrole::text as grantee
    from objects, aclexplode(objects.acl) a
    where objects.owner = 'supabase_admin' and a.grantee::regrole::text in ('anon','authenticated')
    group by kind, name, owner, grantee
    order by kind, name
  `);
  if (adminOwned.length) {
    warnings.push(
      `${adminOwned.length} object${adminOwned.length === 1 ? "" : "s"} owned by supabase_admin still carry the old grants (${adminOwned
        .slice(0, 4)
        .map((o) => `${o.kind} ${o.name}`)
        .join(", ")}${adminOwned.length > 4 ? ", …" : ""})`,
    );
  }

  // PUBLIC still holds USAGE on schema public: harmless while no privilege is granted to
  // PUBLIC on the objects themselves, but it is the other half of the old default
  const [schemaPublic] = await q(`
    select has_schema_privilege('public', 'public', 'USAGE') as usage
  `);
  if (schemaPublic?.usage) warnings.push("PUBLIC still holds USAGE on schema public");

  // ---- report ----
  const width = Math.max(...["", ...failures.map((f) => f.what)].map((s) => String(s).length), 12);
  console.log(`schema public: ${counts.tables} tables, ${counts.sequences} sequences, ${counts.functions} functions`);
  if (failures.length) {
    console.log("");
    console.log(`${"object".padEnd(width)}  problem`);
    console.log(`${"-".repeat(width)}  ${"-".repeat(40)}`);
    for (const f of failures) console.log(`${String(f.what).padEnd(width)}  ${f.why}`);
  }
  if (warnings.length) {
    console.log("");
    console.log("warnings (known leftovers, not a failure):");
    for (const w of warnings) console.log(`  - ${w}`);
  }
  console.log("");
  if (failures.length) {
    console.log(`FAIL: ${failures.length} problem${failures.length === 1 ? "" : "s"} — the database is reachable with the anon key again.`);
    process.exitCode = 1;
  } else {
    console.log("OK: RLS is on for every table, and anon and authenticated hold nothing in schema public.");
  }
} catch (err) {
  console.error("check-db-access: the check itself failed:", String(err).slice(0, 400));
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
