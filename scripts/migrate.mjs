import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
if (!process.env.MIGRATION_DATABASE_URL)
  throw Error("Set MIGRATION_DATABASE_URL");
const db = new pg.Client({
  connectionString: process.env.MIGRATION_DATABASE_URL,
});
await db.connect();
try {
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(7842911)");
  await db.query(
    "CREATE TABLE IF NOT EXISTS public.attend_migration (name text primary key, applied timestamptz default now())",
  );
  for (const name of (await readdir(new URL("../db/", import.meta.url)))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (
      (
        await db.query("SELECT 1 FROM public.attend_migration WHERE name=$1", [
          name,
        ])
      ).rowCount
    )
      continue;
    await db.query(
      await readFile(new URL("../db/" + name, import.meta.url), "utf8"),
    );
    await db.query("INSERT INTO public.attend_migration(name) VALUES($1)", [
      name,
    ]);
    console.log("Applied", name);
  }
  await db.query("COMMIT");
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
