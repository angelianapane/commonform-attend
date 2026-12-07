import { describe, beforeAll, afterAll, it, expect } from "vitest";
import {
  transaction,
  actorFor,
  db,
  uid,
  scope,
  digest,
  limitSession,
} from "../lib/db";
import { scryptSync } from "node:crypto";
import {
  register,
  login,
  invite,
  activate,
  editMember,
  punch,
  addUnit,
  setPolicy,
} from "../lib/service";
import { requestChange, decideChange } from "../lib/requests";
import { entries } from "../lib/report";
import { workspace } from "../lib/workspace";
import type { Actor, Role } from "../lib/core";
if (process.env.TEST_DATABASE !== "synthetic")
  throw Error("Tests require a dedicated TEST_DATABASE=synthetic database");
const password = "Test-only-" + uid(),
  suffix = uid(),
  key = process.env.REGISTRATION_KEY!;
let auditorSession: string;
let owner: Actor,
  other: Actor,
  employee: Actor,
  auditor: Actor,
  supervisor: Actor,
  hr: Actor,
  admin: Actor,
  dept: string,
  empSession: string,
  entry: string;
const account = (n: string) => ({
  organisation: "QA " + n,
  name: n,
  email: n + "-" + suffix + "@example.test",
  password,
  zone: "UTC",
  locale: "en",
  key,
});
async function create(n: string) {
  return transaction(
    async (c) => (await actorFor(c, await register(c, account(n))))!,
  );
}
async function as<T>(a: Actor, f: (c: import("pg").PoolClient) => Promise<T>) {
  return transaction(async (c) => {
    await scope(c, a.tenant);
    return f(c);
  });
}
async function add(role: Role, department = "") {
  return as(owner, async (c) => {
    const code = await invite(c, owner, {
      name: role,
      email: role + "-" + suffix + "@example.test",
      role,
      department,
    });
    const raw = await activate(c, { code, password });
    return { a: (await actorFor(c, raw))!, raw, code };
  });
}
describe("real PostgreSQL transactions and role boundaries", () => {
  beforeAll(async () => {
    owner = await create("first");
    other = await create("second");
    dept = await as(owner, async (c) => {
      await addUnit(c, owner, { kind: "department", name: "Studio" });
      return (await c.query("SELECT id FROM department")).rows[0].id;
    });
    const e = await add("employee", dept);
    employee = e.a;
    empSession = e.raw;
    const auditorAccount = await add("auditor");
    auditor = auditorAccount.a;
    auditorSession = auditorAccount.raw;
    supervisor = (await add("supervisor", dept)).a;
    hr = (await add("hr")).a;
    admin = (await add("admin")).a;
  });
  afterAll(async () => {
    await db.end();
  });
  it("authenticates valid credentials and rejects invalid passwords", async () => {
    await expect(
      transaction((c) => login(c, account("first"))),
    ).resolves.toHaveLength(64);
    await expect(
      transaction((c) => login(c, { ...account("first"), password: "wrong" })),
    ).rejects.toThrow("credentials");
  });
  it("upgrades the legacy password format after successful authentication", async () => {
    const salt = "a".repeat(32);
    const previous =
      salt + "." + scryptSync(password, salt, 64).toString("hex");
    await as(owner, (c) =>
      c.query("UPDATE identity SET password=$1 WHERE id=$2", [
        previous,
        owner.id,
      ]),
    );
    await transaction((c) => login(c, account("first")));
    const updated = await as(
      owner,
      async (c) =>
        (await c.query("SELECT password FROM identity WHERE id=$1", [owner.id]))
          .rows[0].password,
    );
    expect(updated).toMatch(/^scrypt-v1\./);
  });
  it("requires a current actor to use authenticated write rate limits", async () => {
    await expect(limitSession(digest(uid()), "synthetic", 1)).rejects.toThrow(
      "credentials",
    );
    const limiter = "qa-" + suffix;
    await limitSession(empSession, limiter, 1);
    await expect(limitSession(empSession, limiter, 1)).rejects.toThrow(
      "limited",
    );
  });
  it("makes invitation codes single-use", async () => {
    const e = await as(owner, (c) =>
      invite(c, owner, {
        name: "Temp",
        email: "temp-" + suffix + "@example.test",
        role: "employee",
      }),
    );
    await transaction((c) => activate(c, { code: e, password }));
    await expect(
      transaction((c) => activate(c, { code: e, password })),
    ).rejects.toThrow("credentials");
  });
  it("isolates reads, inserts and unscoped reads at the database", async () => {
    expect(
      await as(
        other,
        async (c) =>
          (await c.query("SELECT * FROM member WHERE id=$1", [employee.id]))
            .rowCount,
      ),
    ).toBe(0);
    await expect(
      as(other, (c) =>
        c.query("INSERT INTO department VALUES($1,$2,$3)", [
          owner.tenant,
          uid(),
          "Wrong",
        ]),
      ),
    ).rejects.toMatchObject({ code: "42501" });
    expect(
      await transaction(
        async (c) => (await c.query("SELECT * FROM organisation")).rowCount,
      ),
    ).toBe(0);
  });
  it("restricts grants by role and disallows auditor punches", async () => {
    for (const a of [employee, supervisor, auditor])
      await expect(
        as(a, (c) => addUnit(c, a, { kind: "office", name: "X" })),
      ).rejects.toThrow("forbidden");
    for (const [actor, role] of [
      [hr, "admin"],
      [admin, "owner"],
    ] as const)
      await expect(
        as(actor, (c) =>
          invite(c, actor, { name: "X", email: "x@example.test", role }),
        ),
      ).rejects.toThrow("forbidden");
    await expect(
      as(auditor, (c) =>
        punch(c, auditor, { direction: "in", mode: "office" }),
      ),
    ).rejects.toThrow("forbidden");
  });
  it("serializes simultaneous arrivals and departures", async () => {
    for (const [direction, mode] of [
      ["in", "remote"],
      ["out", "field"],
    ]) {
      const results = await Promise.allSettled(
        [1, 2].map(() =>
          as(employee, (c) => punch(c, employee, { direction, mode })),
        ),
      );
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    }
    const records = await as(employee, (c) =>
      entries(c, employee, "2000-01-01", "2100-01-01"),
    );
    expect(records).toHaveLength(1);
    entry = records[0].id;
    expect(records[0].end_mode).toBe("field");
  });
  it("restricts reports to the person or department", async () => {
    await as(owner, (c) =>
      punch(c, owner, { direction: "in", mode: "office" }),
    );
    for (const a of [employee, supervisor])
      expect(
        (await as(a, (c) => entries(c, a, "2000-01-01", "2100-01-01"))).map(
          (r) => r.person,
        ),
      ).toEqual([employee.id]);
    expect(
      await as(other, (c) => entries(c, other, "2000-01-01", "2100-01-01")),
    ).toHaveLength(0);
  });
  it("records policy changes without changing a captured shift", async () => {
    await as(admin, (c) =>
      setPolicy(c, admin, {
        name: "New QA",
        zone: "Asia/Jakarta",
        locale: "id",
        start: "08:00",
        end: "15:00",
        grace: "20",
        rest: "40",
      }),
    );
    expect(
      await as(
        owner,
        async (c) =>
          (await c.query("SELECT grace FROM attendance WHERE id=$1", [entry]))
            .rows[0].grace,
      ),
    ).toBe(5);
  });
  it("reviews leave atomically, prevents self approval and overlapping leave", async () => {
    const category = await as(
      employee,
      async (c) =>
        (
          await c.query(
            "SELECT id FROM leave_category ORDER BY annual_days DESC",
          )
        ).rows[0].id,
    );
    const f = {
      kind: "leave",
      first: "2027-01-04",
      last: "2027-01-05",
      category,
      note: "Personal leave",
    };
    async function request() {
      return as(employee, async (c) => {
        await requestChange(c, employee, f);
        return (
          await c.query(
            "SELECT id FROM request WHERE state='pending' ORDER BY created DESC",
          )
        ).rows[0].id;
      });
    }
    const id = await request();
    await expect(
      as(employee, (c) => decideChange(c, employee, { id, state: "approved" })),
    ).rejects.toThrow("forbidden");
    await as(supervisor, (c) =>
      decideChange(c, supervisor, { id, state: "approved" }),
    );
    const next = await request();
    await expect(
      as(hr, (c) => decideChange(c, hr, { id: next, state: "approved" })),
    ).rejects.toThrow("balance");
  });
  it("keeps colleagues’ leave and correction details out of the auditor workspace", async () => {
    const view = await workspace(auditorSession, { view: "requests" });
    const employeeView = await workspace(empSession, { view: "requests" });
    expect(view?.requests).toEqual([]);
    expect(view?.pending).toBe(0);
    expect(employeeView?.requests.length).toBeGreaterThan(0);
  });
  it("applies an approved correction and appends an immutable audit event", async () => {
    const now = new Date();
    const d = new Date(+now - 86400000).toISOString().slice(0, 10);
    // An older synthetic entry gives the corrected shift a stable past work date.
    await as(owner, async (c) => {
      await c.query(
        "UPDATE attendance SET work_date=$1,entered=$1::date+time '09:00',departed=$1::date+time '17:00' WHERE id=$2",
        [d, entry],
      );
    });
    const id = await as(employee, async (c) => {
      await requestChange(c, employee, {
        kind: "correction",
        entry,
        start: d + "T09:15",
        end: d + "T16:30",
        note: "Corrected checkout",
      });
      return (await c.query("SELECT id FROM request WHERE kind='correction'"))
        .rows[0].id;
    });
    await as(hr, (c) => decideChange(c, hr, { id, state: "approved" }));
    const count = await as(
      hr,
      async (c) =>
        (
          await c.query(
            "SELECT 1 FROM audit WHERE target=$1 AND action='request.approved'",
            [id],
          )
        ).rowCount,
    );
    expect(count).toBe(1);
    await expect(
      as(hr, (c) => c.query("DELETE FROM audit")),
    ).rejects.toMatchObject({ code: "42501" });
  });
  it("revokes sessions when a member is disabled", async () => {
    await as(owner, (c) =>
      editMember(c, owner, {
        id: employee.id,
        name: "Offboarded",
        role: "employee",
        active: "false",
      }),
    );
    expect(await transaction((c) => actorFor(c, empSession))).toBeNull();
  });
});
