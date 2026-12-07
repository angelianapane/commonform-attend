import { expect, test, beforeAll, afterAll } from "vitest";
import sharp from "sharp";
import { transaction, actorFor, scope, uid, db, type Tx } from "../lib/db";
import { type Actor } from "../lib/core";
import { register, invite, activate, punch, addUnit } from "../lib/service";
import {
  verificationPolicy,
  reviewEvidence,
  withinOffice,
  configureOffice,
} from "../lib/verification";
import { erasure } from "../lib/privacy";
import { GET as evidenceGet } from "../app/evidence/[id]/route";
import { vi } from "vitest";
let requestSession: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (requestSession ? { value: requestSession } : undefined),
  }),
}));
if (process.env.TEST_DATABASE !== "synthetic")
  throw Error("Synthetic database required");
const password = "Synthetic" + uid();
let owner: Actor,
  employee: Actor,
  outsider: Actor,
  employeeToken: string,
  ownerToken: string,
  otherToken: string,
  office: string;
const run = <T>(a: Actor, fn: (c: Tx) => Promise<T>) =>
  transaction(async (c) => {
    await scope(c, a.tenant);
    return fn(c);
  });
const policy = {
  reason: "Verify scheduled studio visits",
  accuracy: "50",
  evidence_days: "7",
  attendance_days: "90",
};
beforeAll(async () => {
  async function ownerAccount() {
    return transaction(async (c) => {
      const session = await register(c, {
        name: "Test Owner",
        organisation: "Test Org",
        email: uid() + "@example.test",
        zone: "UTC",
        locale: "en",
        key: process.env.REGISTRATION_KEY!,
        password,
      });
      return { a: (await actorFor(c, session))!, session };
    });
  }
  const first = await ownerAccount(),
    second = await ownerAccount();
  owner = first.a;
  ownerToken = first.session;
  outsider = second.a;
  otherToken = second.session;
  await run(owner, async (c) => {
    const code = await invite(c, owner, {
      name: "Worker",
      email: uid() + "@example.test",
      role: "employee",
    });
    employeeToken = await activate(c, { code, password });
    employee = (await actorFor(c, employeeToken))!;
    await addUnit(c, owner, { kind: "office", name: "Test point" });
    office = (await c.query("SELECT id FROM office")).rows[0].id;
  });
});
afterAll(() => db.end());
test("rejects inaccurate positions and accepts a precise point inside a synthetic boundary", () => {
  const site = { latitude: 0, longitude: 0, radius: 75 };
  expect(withinOffice(0, 0, 10, site, 50)).toBe(true);
  expect(withinOffice(0, 0, 60, site, 50)).toBe(false);
  expect(withinOffice(0.1, 0.1, 1, site, 50)).toBe(false);
  expect(withinOffice(NaN, 0, 1, site, 50)).toBe(false);
});
test("default policy ignores unsolicited evidence and photo evidence cannot be fetched anonymously", async () => {
  await run(owner, (c) =>
    punch(c, owner, { direction: "in", mode: "remote", image: "ignored" }),
  );
  expect(
    await run(
      owner,
      async (c) => (await c.query("SELECT * FROM verification")).rowCount,
    ),
  ).toBe(0);
  requestSession = undefined;
  expect(
    (
      await evidenceGet(new Request("http://localhost"), {
        params: Promise.resolve({ id: uid() }),
      })
    ).status,
  ).toBe(401);
});
test("requires a declared purpose and limits configuration to administrators", async () => {
  await expect(
    run(owner, (c) =>
      verificationPolicy(c, owner, { ...policy, geo: "on", reason: "" }),
    ),
  ).rejects.toThrow("invalid");
  await expect(
    run(employee, (c) => verificationPolicy(c, employee, policy)),
  ).rejects.toThrow("forbidden");
  await run(owner, (c) =>
    verificationPolicy(c, owner, { ...policy, geo: "on", photo: "on" }),
  );
  await run(owner, (c) =>
    configureOffice(c, owner, {
      id: office,
      lat: "0",
      lon: "0",
      radius: "100",
    }),
  );
});
test("invalid image rolls back the punch; private normalised JPEG follows tenant, subject and expiry", async () => {
  const f = {
    mode: "office",
    direction: "in",
    office,
    lat: "0",
    lon: "0",
    accuracy: "10",
    verify: "device",
  };
  await expect(
    run(employee, (c) =>
      punch(c, employee, { ...f, image: "data:image/jpeg;base64,YQ==" }),
    ),
  ).rejects.toThrow("invalid");
  const jpeg = await sharp({
    create: { width: 20, height: 16, channels: 3, background: "#d3e5db" },
  })
    .jpeg()
    .toBuffer();
  await run(employee, (c) =>
    punch(c, employee, {
      ...f,
      image: "data:image/jpeg;base64," + jpeg.toString("base64"),
    }),
  );
  const v = await run(
    employee,
    async (c) => (await c.query("SELECT id,state FROM verification")).rows[0],
  );
  expect(v.state).toBe("verified");
  const fetch = () =>
    evidenceGet(new Request("http://localhost"), {
      params: Promise.resolve({ id: v.id }),
    });
  for (const raw of [employeeToken, ownerToken]) {
    requestSession = raw;
    const response = await fetch();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
  }
  requestSession = otherToken;
  expect((await fetch()).status).toBe(404);
  expect(
    await run(
      outsider,
      async (c) => (await c.query("SELECT * FROM verification")).rowCount,
    ),
  ).toBe(0);
  await run(owner, (c) =>
    c.query(
      "UPDATE verification SET expires=now()-interval '1 minute' WHERE id=$1",
      [v.id],
    ),
  );
  requestSession = ownerToken;
  expect((await fetch()).status).toBe(404);
});
test("manual fallback records a punch and allows review without evidence", async () => {
  await run(employee, (c) =>
    punch(c, employee, { direction: "out", mode: "office", verify: "manual" }),
  );
  const row = await run(
    employee,
    async (c) =>
      (await c.query("SELECT * FROM verification WHERE direction='out'"))
        .rows[0],
  );
  expect(row.state).toBe("manual");
  expect(row.photo).toBeNull();
  await run(owner, (c) =>
    reviewEvidence(c, owner, { id: row.id, state: "accepted" }),
  );
  expect(
    await run(
      owner,
      async (c) =>
        (await c.query("SELECT state FROM verification WHERE id=$1", [row.id]))
          .rows[0].state,
    ),
  ).toBe("accepted");
});
test("approved erasure removes records, evidence and active access", async () => {
  await run(employee, (c) => erasure(c, employee, { action: "request" }));
  const id = await run(
    owner,
    async (c) => (await c.query("SELECT id FROM erasure")).rows[0].id,
  );
  await run(owner, (c) => erasure(c, owner, { action: "approved", id }));
  expect(await transaction((c) => actorFor(c, employeeToken))).toBeNull();
  expect(
    await run(
      owner,
      async (c) =>
        (
          await c.query("SELECT * FROM attendance WHERE person=$1", [
            employee.id,
          ])
        ).rowCount,
    ),
  ).toBe(0);
  expect(
    await run(
      owner,
      async (c) => (await c.query("SELECT * FROM verification")).rowCount,
    ),
  ).toBe(0);
});
