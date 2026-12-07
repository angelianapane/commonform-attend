import { z } from "zod";
import { DateTime } from "luxon";
import { type Tx, uid, audit } from "./db.ts";
import {
  type Actor,
  Problem,
  requireRole,
  dayField,
  nameField,
} from "./core.ts";
import type { Input } from "./service.ts";
export async function requestChange(c: Tx, a: Actor, f: Input) {
  if (a.role === "auditor") throw new Problem("forbidden");
  const id = uid(),
    note = z.string().trim().min(3).max(400).parse(f.note);
  if (f.kind === "leave") {
    const first = dayField.parse(f.first),
      last = dayField.parse(f.last),
      category = z.uuid().parse(f.category);
    if (last < first || last.slice(0, 4) !== first.slice(0, 4))
      throw new Problem("invalid");
    await c.query(
      "INSERT INTO request(tenant,id,person,kind,note,category,first_day,last_day) VALUES($1,$2,$3,'leave',$4,$5,$6,$7)",
      [a.tenant, id, a.id, note, category, first, last],
    );
  } else if (f.kind === "correction") {
    const entry = z.uuid().parse(f.entry);
    const row = (
      await c.query(
        "SELECT work_date::text,zone,entered FROM attendance WHERE id=$1 AND person=$2",
        [entry, a.id],
      )
    ).rows[0];
    if (!row) throw new Problem("invalid");
    const zone = row.zone;
    const parseTime = (s: string) =>
      DateTime.fromISO(z.iso.datetime({ local: true }).parse(s), { zone });
    const start = parseTime(f.start),
      end = parseTime(f.end);
    if (
      !row ||
      !start.isValid ||
      !end.isValid ||
      (start.toISODate() !== row.work_date &&
        start.toISODate() !==
          DateTime.fromJSDate(row.entered, { zone }).toISODate()) ||
      end <= start ||
      end.diff(start, "hours").hours > 36 ||
      end.toMillis() > Date.now()
    )
      throw new Problem("invalid");
    await c.query(
      "INSERT INTO request(tenant,id,person,kind,note,entry,new_in,new_out) VALUES($1,$2,$3,'correction',$4,$5,$6,$7)",
      [a.tenant, id, a.id, note, entry, start.toJSDate(), end.toJSDate()],
    );
  } else throw new Problem("invalid");
  await audit(c, a, "request.submitted", id);
}
export async function decideChange(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin", "hr", "supervisor");
  const state = z.enum(["approved", "declined"]).parse(f.state),
    id = z.uuid().parse(f.id);
  const r = (
    await c.query(
      "SELECT r.*,m.department FROM request r JOIN member m ON (m.tenant,m.id)=(r.tenant,r.person) WHERE r.id=$1 FOR UPDATE OF r",
      [id],
    )
  ).rows[0];
  if (
    !r ||
    r.person === a.id ||
    (a.role === "supervisor" &&
      (!a.department || r.department !== a.department))
  )
    throw new Problem("forbidden");
  if (r.state !== "pending") throw new Problem("conflict");
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    r.person,
  ]);
  if (state === "approved" && r.kind === "correction") {
    const prior = (
      await c.query(
        "SELECT entered,departed FROM attendance WHERE id=$1 FOR UPDATE",
        [r.entry],
      )
    ).rows[0];
    await audit(c, a, "attendance.corrected", r.entry, {
      previous_in: prior.entered,
      previous_out: prior.departed,
      new_in: r.new_in,
      new_out: r.new_out,
    });
    await c.query(
      "UPDATE attendance SET entered=$1,departed=$2,end_mode=coalesce(end_mode,start_mode) WHERE id=$3 AND person=$4",
      [r.new_in, r.new_out, r.entry, r.person],
    );
  }
  if (state === "approved" && r.kind === "leave") {
    const check = (
      await c.query(
        `SELECT (SELECT count(*) FROM request o WHERE o.person=r.person AND o.state='approved' AND o.kind='leave' AND o.first_day<=r.last_day AND o.last_day>=r.first_day) AS overlaps,
   (SELECT coalesce(sum(o.last_day-o.first_day+1),0) FROM request o WHERE o.person=r.person AND o.category=r.category AND o.state='approved' AND extract(year FROM o.first_day)=extract(year FROM r.first_day)) + (r.last_day-r.first_day+1) > coalesce((SELECT b.days FROM leave_allowance b WHERE b.person=r.person AND b.category=r.category AND b.year=extract(year FROM r.first_day)),k.annual_days) AS excessive
   FROM request r JOIN leave_category k ON (k.tenant,k.id)=(r.tenant,r.category) WHERE r.id=$1`,
        [id],
      )
    ).rows[0];
    if (Number(check.overlaps) || check.excessive) throw new Problem("balance");
  }
  await c.query("UPDATE request SET state=$1,reviewer=$2 WHERE id=$3", [
    state,
    a.id,
    id,
  ]);
  await audit(c, a, "request." + state, id);
}
export async function category(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin", "hr");
  const id = uid();
  await c.query("INSERT INTO leave_category VALUES($1,$2,$3,$4)", [
    a.tenant,
    id,
    nameField.parse(f.name),
    z.coerce.number().int().min(0).max(366).parse(f.days),
  ]);
  await audit(c, a, "leave.category_created", id);
}
