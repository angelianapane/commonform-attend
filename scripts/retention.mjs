import pg from "pg";
// Run with the operator identity on a schedule. Preview unless --apply is explicit.
if (!process.env.MIGRATION_DATABASE_URL)
  throw Error("Set MIGRATION_DATABASE_URL");
const apply = process.argv.includes("--apply");
const c = new pg.Client({
  connectionString: process.env.MIGRATION_DATABASE_URL,
});
await c.connect();
try {
  await c.query("BEGIN");
  await c.query("SET LOCAL search_path TO attend,pg_catalog");
  const role = (
    await c.query(
      "SELECT rolsuper OR rolbypassrls AS allowed FROM pg_roles WHERE rolname=current_user",
    )
  ).rows[0];
  if (!role.allowed)
    throw Error("Maintenance requires an offline operator role with BYPASSRLS");
  const operations = [
    [
      "photos",
      "UPDATE verification SET photo=NULL WHERE photo IS NOT NULL AND expires<=now()",
    ],
    [
      "attendance",
      "DELETE FROM attendance a USING organisation o WHERE a.tenant=o.tenant AND a.departed IS NOT NULL AND a.work_date<(now() AT TIME ZONE o.zone)::date-o.attendance_days",
    ],
    [
      "leave requests",
      "DELETE FROM request r USING organisation o WHERE r.tenant=o.tenant AND r.kind='leave' AND r.last_day<date_trunc('year',now() AT TIME ZONE o.zone)::date AND r.last_day<(now() AT TIME ZONE o.zone)::date-o.attendance_days",
    ],
    ["sessions", "DELETE FROM session WHERE expires<=now()"],
    ["throttles", "DELETE FROM throttle WHERE until_ts<=now()"],
    [
      "invitations",
      "UPDATE identity SET invite_digest=NULL,invite_until=NULL WHERE invite_until<=now() AND invite_digest IS NOT NULL",
    ],
  ];
  for (const [label, sql] of operations)
    console.log(label, (await c.query(sql)).rowCount);
  await c.query(apply ? "COMMIT" : "ROLLBACK");
  console.log(apply ? "Retention applied" : "Preview rolled back");
} finally {
  await c.end();
}
