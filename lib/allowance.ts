import { z } from "zod";
import { type Actor, requireRole, Problem } from "./core.ts";
import { type Tx, audit } from "./db.ts";
import type { Input } from "./service.ts";
export async function allowance(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin", "hr");
  const person = z.uuid().parse(f.person),
    category = z.uuid().parse(f.category),
    year = z.coerce.number().int().min(1970).max(2200).parse(f.year),
    days = z.coerce.number().int().min(0).max(366).parse(f.days);
  if (person === a.id) throw new Problem("forbidden");
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    person,
  ]);
  const used = Number(
    (
      await c.query(
        "SELECT coalesce(sum(last_day-first_day+1),0) AS n FROM request WHERE person=$1 AND category=$2 AND extract(year FROM first_day)=$3 AND state='approved'",
        [person, category, year],
      )
    ).rows[0].n,
  );
  if (days < used) throw new Problem("balance");
  await c.query(
    "INSERT INTO leave_allowance VALUES($1,$2,$3,$4,$5) ON CONFLICT(tenant,person,category,year) DO UPDATE SET days=excluded.days",
    [a.tenant, person, category, year, days],
  );
  await audit(c, a, "leave.allowance_updated", person, {
    category,
    year,
    days,
  });
}
