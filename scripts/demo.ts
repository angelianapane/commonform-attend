import { DateTime } from "luxon";
import {
  db,
  transaction,
  scope,
  uid,
  actorFor,
  audit,
  hashPassword,
  digest,
} from "../lib/db.ts";
import { register, addUnit } from "../lib/service.ts";
if (!process.env.DEMO_PASSWORD || process.env.DEMO_PASSWORD.length < 12)
  throw Error("Set a unique DEMO_PASSWORD of at least 12 characters.");
if (process.env.TEST_DATABASE !== "synthetic")
  throw Error("Set TEST_DATABASE=synthetic on a dedicated demo database.");
const password = process.env.DEMO_PASSWORD;
try {
  await transaction(async (c) => {
    const email = "owner@alder.example";
    await c.query("SELECT pg_advisory_xact_lock(362900)");
    await c.query("SELECT set_config('attend.login_email',$1,true)", [email]);
    if (
      (await c.query("SELECT 1 FROM identity WHERE email=$1", [email])).rowCount
    ) {
      console.log("Synthetic organisation already exists");
      return;
    }
    const session = await register(c, {
      organisation: "Alder Studio",
      name: "Rowan Vale",
      email,
      password,
      zone: "UTC",
      locale: "en",
      key: process.env.REGISTRATION_KEY!,
    });
    const a = (await actorFor(c, session))!;
    await addUnit(c, a, { kind: "office", name: "Studio North" });
    for (const name of ["Operations", "Design", "Editorial"])
      await addUnit(c, a, { kind: "department", name });
    const deps = (await c.query("SELECT id FROM department ORDER BY name"))
      .rows;
    const names = [
      "River Wren",
      "Tess Linden",
      "Eden Moss",
      "Arden Reed",
      "Aster Finch",
      "Mika Grove",
    ];
    for (const [i, name] of names.entries()) {
      const id = uid(),
        hash = await hashPassword(password);
      await c.query(
        "INSERT INTO identity(id,email,password,home) VALUES($1,$2,$3,$4)",
        [id, "member" + (i + 1) + "@alder.example", hash, a.tenant],
      );
      await c.query(
        "INSERT INTO member(tenant,id,name,role,department) VALUES($1,$2,$3,$4,$5)",
        [
          a.tenant,
          id,
          name,
          i === 0
            ? "hr"
            : i === 1
              ? "supervisor"
              : i === 5
                ? "auditor"
                : "employee",
          deps[i % 3].id,
        ],
      );
      if (i === 5) continue;
      for (let d = 7; d >= 1; d--) {
        if ((d + i) % 6 === 0) continue;
        const day = DateTime.utc().startOf("day").minus({ days: d }),
          start = day.plus({ hours: 9 }),
          end = day.plus({ hours: 17 }),
          late = (i + d) % 5 === 0;
        await c.query(
          `INSERT INTO attendance(tenant,id,person,work_date,entered,departed,start_mode,end_mode,planned_start,planned_end,grace,break_minutes) VALUES($1,$2,$3,$4,$5,$6,$7,$7,$8,$9,5,30)`,
          [
            a.tenant,
            uid(),
            id,
            day.toISODate(),
            start.plus({ minutes: late ? 13 : -4 }).toJSDate(),
            end.plus({ minutes: i }).toJSDate(),
            ["office", "remote", "field"][i % 3],
            start.toJSDate(),
            end.toJSDate(),
          ],
        );
      }
    }
    await audit(c, a, "demo.seeded");
    await c.query("DELETE FROM session WHERE digest=$1", [digest(session)]);
    console.log(
      "Seeded Alder Studio. Owner: owner@alder.example. Password: use your DEMO_PASSWORD.",
    );
  });
} finally {
  await db.end();
}
