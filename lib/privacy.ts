import { z } from "zod";
import { type Actor, Problem, requireRole } from "./core.ts";
import { type Tx, audit, uid } from "./db.ts";
import type { Input } from "./service.ts";
export async function erasure(c: Tx, a: Actor, f: Input) {
  if (f.action === "request") {
    if (a.role === "owner") throw new Problem("forbidden");
    const id = uid();
    await c.query("INSERT INTO erasure(tenant,id,person) VALUES($1,$2,$3)", [
      a.tenant,
      id,
      a.id,
    ]);
    await audit(c, a, "erasure.requested", id);
    return;
  }
  requireRole(a, "owner");
  const id = z.uuid().parse(f.id),
    state = z.enum(["approved", "declined"]).parse(f.action);
  const req = (
    await c.query(
      "SELECT * FROM erasure WHERE id=$1 AND state='pending' FOR UPDATE",
      [id],
    )
  ).rows[0];
  if (!req || req.person === a.id) throw new Problem("forbidden");
  if (state === "approved") {
    await c.query("SELECT id FROM member WHERE id=$1 FOR UPDATE", [req.person]);
    await c.query("DELETE FROM leave_allowance WHERE person=$1", [req.person]);
    await c.query("DELETE FROM request WHERE person=$1", [req.person]);
    await c.query("DELETE FROM attendance WHERE person=$1", [req.person]);
    await c.query("DELETE FROM session WHERE subject=$1", [req.person]);
    await c.query(
      "UPDATE member SET name='Erased account',active=false,department=NULL,shift_id=NULL,exempt=false,role='employee' WHERE id=$1",
      [req.person],
    );
    await c.query(
      "UPDATE identity SET email=$1,password=NULL,invite_digest=NULL,invite_until=NULL WHERE id=$2",
      [uid() + "@erased.invalid", req.person],
    );
  }
  await c.query("UPDATE erasure SET state=$1 WHERE id=$2", [state, id]);
  await audit(c, a, "erasure." + state, id);
}
