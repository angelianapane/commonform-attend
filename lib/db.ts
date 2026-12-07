import pg from "pg";
import type { PoolClient } from "pg";
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { Problem } from "./core.ts";
import type { Actor } from "./core.ts";
const scryptCost = 2 ** 17;
const legacyCost = 2 ** 14;
const derive = (password: string, salt: string, cost: number) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: cost, r: 8, p: 1, maxmem: 160 * 1024 ** 2 },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
export const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 4,
  connectionTimeoutMillis: 8000,
});
export type Tx = PoolClient;
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const token = () => randomBytes(32).toString("hex");
export const uid = randomUUID;
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt, scryptCost);
  return "scrypt-v1." + salt + "." + key.toString("hex");
}
export function needsRehash(stored: string) {
  return /^[a-f0-9]{32}\.[a-f0-9]{128}$/.test(stored);
}
export async function matches(password: string, stored: string | null) {
  const current = stored?.match(/^scrypt-v1\.([a-f0-9]{32})\.([a-f0-9]{128})$/);
  const legacy = stored?.match(/^([a-f0-9]{32})\.([a-f0-9]{128})$/);
  const valid = current ?? legacy;
  const actual = await derive(
    password,
    valid?.[1] ?? "0".repeat(32),
    legacy ? legacyCost : scryptCost,
  );
  const expected = Buffer.from(valid?.[2] ?? "0".repeat(128), "hex");
  return timingSafeEqual(actual, expected) && !!valid;
}
export async function transaction<T>(fn: (c: Tx) => Promise<T>) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    await c.query("SET LOCAL ROLE attend_runtime");
    await c.query("SET LOCAL search_path TO attend,pg_catalog");
    await c.query("SET LOCAL TIME ZONE 'UTC'");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export async function scope(c: Tx, id: string) {
  await c.query("SELECT set_config('attend.tenant',$1,true)", [id]);
}
export async function actorFor(
  c: Tx,
  raw?: string,
  lock = false,
): Promise<Actor | null> {
  if (!raw || !/^[a-f0-9]{64}$/.test(raw)) return null;
  await c.query("SELECT set_config('attend.session',$1,true)", [digest(raw)]);
  const s = (
    await c.query(
      "SELECT subject,tenant FROM session WHERE digest=$1 AND expires>now()",
      [digest(raw)],
    )
  ).rows[0];
  if (!s) return null;
  await scope(c, s.tenant);
  const row = (
    await c.query(
      "SELECT id,tenant,name,role,department,active,exempt FROM member WHERE id=$1 AND active" +
        (lock ? " FOR SHARE" : ""),
      [s.subject],
    )
  ).rows[0];
  return row ?? null;
}
export async function audit(
  c: Tx,
  a: Pick<Actor, "tenant" | "id">,
  action: string,
  target: string = a.id,
  changes?: Record<string, unknown>,
) {
  await c.query(
    "INSERT INTO audit(tenant,actor,action,target,changes) VALUES($1,$2,$3,$4,$5)",
    [a.tenant, a.id, action, target, changes ?? null],
  );
}
export async function newSession(c: Tx, person: string, tenant: string) {
  const raw = token();
  await c.query(
    "INSERT INTO session VALUES($1,$2,$3,now()+interval '12 hours')",
    [digest(raw), person, tenant],
  );
  return raw;
}
export async function limit(key: string, max: number) {
  const hits = await transaction(async (c) => {
    return (
      await c.query(
        `INSERT INTO throttle VALUES($1,1,now()+interval '10 minutes')
   ON CONFLICT(key) DO UPDATE SET
     hits=CASE WHEN throttle.until_ts<=now() THEN 1 ELSE least(throttle.hits,1000000)+1 END,
     until_ts=CASE WHEN throttle.until_ts<=now() THEN EXCLUDED.until_ts ELSE throttle.until_ts END
   RETURNING hits`,
        [digest(key)],
      )
    ).rows[0].hits;
  });
  if (hits > max) throw new Problem("limited");
}

export async function limitSession(
  raw: string | undefined,
  prefix: string,
  max: number,
) {
  const actor = raw ? await transaction((c) => actorFor(c, raw)) : null;
  if (!actor) throw new Problem("credentials");
  await limit(prefix + ":" + actor.tenant + ":" + actor.id, max);
}
