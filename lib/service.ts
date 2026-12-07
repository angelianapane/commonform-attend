import { DateTime } from "luxon";
import { verifyPunch } from "./verification.ts";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
import {
  type Actor,
  Problem,
  requireRole,
  roles,
  nameField,
  emailField,
  passwordField,
  zoneField,
  timeField,
  modeField,
  plan,
} from "./core.ts";
import {
  type Tx,
  scope,
  uid,
  token,
  digest,
  audit,
  hashPassword,
  matches,
  needsRehash,
  newSession,
} from "./db.ts";
export type Input = Record<string, string>;
const uuid = z.uuid();
const locale = z.enum(["en", "id"]);
const managed = ["owner", "admin", "hr"] as const;
export async function register(c: Tx, f: Input) {
  const v = z
    .object({
      organisation: nameField,
      name: nameField,
      email: emailField,
      password: passwordField,
      zone: zoneField,
      locale,
    })
    .parse(f);
  const key = process.env.REGISTRATION_KEY;
  if (
    !key ||
    !timingSafeEqual(Buffer.from(digest(key)), Buffer.from(digest(f.key ?? "")))
  )
    throw new Problem("credentials");
  const tenant = uid(),
    id = uid();
  await scope(c, tenant);
  await c.query(
    "INSERT INTO organisation(tenant,name,zone,locale) VALUES($1,$2,$3,$4)",
    [tenant, v.organisation, v.zone, v.locale],
  );
  await c.query(
    "INSERT INTO identity(id,email,password,home) VALUES($1,$2,$3,$4)",
    [id, v.email, await hashPassword(v.password), tenant],
  );
  await c.query(
    "INSERT INTO member(tenant,id,name,role) VALUES($1,$2,$3,'owner')",
    [tenant, id, v.name],
  );
  for (const [label, days] of v.locale === "id"
    ? [
        ["Tahunan", 12],
        ["Sakit", 10],
        ["Khusus", 3],
      ]
    : [
        ["Annual", 12],
        ["Sick", 10],
        ["Special", 3],
      ])
    await c.query("INSERT INTO leave_category VALUES($1,$2,$3,$4)", [
      tenant,
      uid(),
      label,
      days,
    ]);
  await audit(c, { tenant, id }, "organisation.created", tenant);
  return newSession(c, id, tenant);
}
export async function login(c: Tx, f: Input) {
  const email = emailField.parse(f.email);
  const p = z.string().min(1).max(128).parse(f.password);
  await c.query("SELECT set_config('attend.login_email',$1,true)", [email]);
  const account = (
    await c.query("SELECT * FROM identity WHERE email=$1", [email])
  ).rows[0];
  if (!(await matches(p, account?.password ?? null)))
    throw new Problem("credentials");
  await scope(c, account.home);
  if (
    !(
      await c.query("SELECT 1 FROM member WHERE id=$1 AND active", [account.id])
    ).rowCount
  )
    throw new Problem("credentials");
  if (needsRehash(account.password)) {
    await c.query(
      "UPDATE identity SET password=$1 WHERE id=$2 AND password=$3",
      [await hashPassword(p), account.id, account.password],
    );
  }
  return newSession(c, account.id, account.home);
}
export async function activate(c: Tx, f: Input) {
  const p = passwordField.parse(f.password),
    code = z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .parse(f.code);
  await c.query("SELECT set_config('attend.invite',$1,true)", [digest(code)]);
  const home = (
    await c.query(
      "SELECT home FROM identity WHERE invite_digest=$1 AND invite_until>now()",
      [digest(code)],
    )
  ).rows[0]?.home;
  if (!home) throw new Problem("credentials");
  await scope(c, home);
  const row = (
    await c.query(
      "UPDATE identity SET password=$1, invite_digest=NULL,invite_until=NULL WHERE invite_digest=$2 AND invite_until>now() RETURNING id,home",
      [await hashPassword(p), digest(code)],
    )
  ).rows[0];
  if (!row) throw new Problem("credentials");
  await scope(c, row.home);
  if (
    !(await c.query("SELECT 1 FROM member WHERE id=$1 AND active", [row.id]))
      .rowCount
  )
    throw new Problem("credentials");
  await audit(c, { tenant: row.home, id: row.id }, "account.activated");
  return newSession(c, row.id, row.home);
}
function mayAssign(a: Actor, role: string) {
  requireRole(a, ...managed);
  const allowed =
    a.role === "owner"
      ? roles.filter((r) => r !== "owner")
      : a.role === "admin"
        ? ["hr", "supervisor", "employee", "auditor"]
        : ["employee"];
  if (!allowed.some((r) => r === role)) throw new Problem("forbidden");
}
export async function invite(c: Tx, a: Actor, f: Input) {
  const v = z
    .object({ name: nameField, email: emailField, role: z.enum(roles) })
    .parse(f);
  mayAssign(a, v.role);
  const department = f.department ? uuid.parse(f.department) : null;
  if (v.role === "supervisor" && !department) throw new Problem("invalid");
  const id = uid(),
    code = token();
  await c.query(
    "INSERT INTO identity(id,email,invite_digest,invite_until,home) VALUES($1,$2,$3,now()+interval '24 hours',$4)",
    [id, v.email, digest(code), a.tenant],
  );
  await c.query(
    "INSERT INTO member(tenant,id,name,role,department) VALUES($1,$2,$3,$4,$5)",
    [a.tenant, id, v.name, v.role, department],
  );
  await audit(c, a, "member.invited", id);
  return code;
}
export async function editMember(c: Tx, a: Actor, f: Input) {
  requireRole(a, ...managed);
  const id = uuid.parse(f.id),
    role = z.enum(roles).parse(f.role);
  if (id === a.id) throw new Problem("forbidden");
  const old = (
    await c.query("SELECT * FROM member WHERE id=$1 FOR UPDATE", [id])
  ).rows[0];
  if (!old) throw new Problem("invalid");
  mayAssign(a, old.role);
  mayAssign(a, role);
  const department = f.department ? uuid.parse(f.department) : null;
  if (role === "supervisor" && !department) throw new Problem("invalid");
  const active = z.enum(["true", "false"]).parse(f.active) === "true";
  await c.query(
    "UPDATE member SET name=$2,role=$3,department=$4,active=$5 WHERE id=$1",
    [id, nameField.parse(f.name), role, department, active],
  );
  if (!active) {
    await c.query("DELETE FROM session WHERE subject=$1", [id]);
    await c.query(
      "UPDATE identity SET invite_digest=NULL,invite_until=NULL WHERE id=$1",
      [id],
    );
  }
  await c.query("UPDATE member SET exempt=$1,shift_id=$2 WHERE id=$3", [
    f.exempt === "on",
    f.shift ? uuid.parse(f.shift) : null,
    id,
  ]);
  await audit(c, a, "member.updated", id, {
    previous: {
      role: old.role,
      department: old.department,
      active: old.active,
      exempt: old.exempt,
      shift: old.shift_id,
    },
    current: {
      role,
      department,
      active,
      exempt: f.exempt === "on",
      shift: f.shift || null,
    },
  });
}
export async function setPolicy(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin");
  const v = z
    .object({
      name: nameField,
      zone: zoneField,
      locale,
      start: timeField,
      end: timeField,
      grace: z.coerce.number().int().min(0).max(120),
      rest: z.coerce.number().int().min(0).max(240),
    })
    .parse(f);
  if (v.start === v.end) throw new Problem("invalid");
  await c.query(
    "UPDATE organisation SET name=$1,zone=$2,locale=$3,start_time=$4,end_time=$5,grace=$6,break_minutes=$7,flexible=$8 WHERE tenant=$9",
    [
      v.name,
      v.zone,
      v.locale,
      v.start,
      v.end,
      v.grace,
      v.rest,
      f.flexible === "on",
      a.tenant,
    ],
  );
  if (f.workdays) {
    const weekdays = z
      .array(z.coerce.number().int().min(1).max(7))
      .min(1)
      .max(7)
      .parse(f.workdays.split(","));
    await c.query("UPDATE organisation SET weekdays=$1", [weekdays]);
  }
  await audit(c, a, "policy.updated", a.tenant);
}
export async function addUnit(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin", "hr");
  const table = z.enum(["department", "office"]).parse(f.kind);
  const id = uid();
  await c.query("INSERT INTO " + table + " VALUES($1,$2,$3)", [
    a.tenant,
    id,
    nameField.parse(f.name),
  ]);
  await audit(c, a, table + ".created", id);
}
export async function currentPlan(
  c: Tx,
  person: string,
  policy: {
    zone: string;
    start_time: string;
    end_time: string;
    flexible: boolean;
  },
  at: Date,
) {
  const shift = (
    await c.query(
      "SELECT s.starts,s.ends FROM shift s JOIN member m ON (s.tenant,s.id)=(m.tenant,m.shift_id) WHERE m.id=$1",
      [person],
    )
  ).rows[0];
  return plan(
    at,
    policy.zone,
    shift?.starts ?? policy.start_time,
    shift?.ends ?? policy.end_time,
    policy.flexible,
  );
}
export async function punch(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin", "hr", "supervisor", "employee");
  const mode = modeField.parse(f.mode),
    direction = z.enum(["in", "out"]).parse(f.direction);
  const office = mode === "office" && f.office ? uuid.parse(f.office) : null;
  // Serialize the complete check-and-write operation, including retries.
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [a.id]);
  const open = (
    await c.query(
      "SELECT id FROM attendance WHERE person=$1 AND departed IS NULL",
      [a.id],
    )
  ).rows[0];
  const at: Date = (await c.query("SELECT clock_timestamp() AS at")).rows[0].at;
  if (direction === "out") {
    if (!open) throw new Problem("duplicate");
    await c.query(
      "UPDATE attendance SET departed=$1,end_mode=$2,end_office=$3 WHERE id=$4",
      [at, mode, office, open.id],
    );
    await verifyPunch(c, a, open.id, f);
    await audit(c, a, "attendance.out", open.id);
    return;
  }
  if (open) throw new Problem("duplicate");
  const o = (await c.query("SELECT * FROM organisation FOR SHARE")).rows[0];
  const p = await currentPlan(c, a.id, o, at);
  const holiday = (
    await c.query("SELECT 1 FROM holiday WHERE day=$1", [p.workDate])
  ).rowCount;
  if (holiday || !o.weekdays.includes(DateTime.fromISO(p.workDate).weekday)) {
    p.plannedStart = null;
    p.plannedEnd = null;
  }
  const id = uid();
  const row = await c.query(
    `INSERT INTO attendance(tenant,id,person,work_date,entered,start_mode,start_office,planned_start,planned_end,grace,break_minutes,zone)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING`,
    [
      a.tenant,
      id,
      a.id,
      p.workDate,
      at,
      mode,
      office,
      p.plannedStart,
      p.plannedEnd,
      o.grace,
      o.break_minutes,
      o.zone,
    ],
  );
  if (!row.rowCount) throw new Problem("duplicate");
  await verifyPunch(c, a, id, f);
  await audit(c, a, "attendance.in", id);
}
