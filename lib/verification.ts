import sharp from "sharp";
import { z } from "zod";
import {
  type Actor,
  Problem,
  requireRole,
  nameField,
  timeField,
  dayField,
} from "./core.ts";
import { type Tx, audit, uid } from "./db.ts";
import type { Input } from "./service.ts";
export function withinOffice(
  lat: number,
  lon: number,
  accuracy: number,
  office: { latitude: number; longitude: number; radius: number },
  threshold: number,
) {
  if (
    ![
      lat,
      lon,
      accuracy,
      office.latitude,
      office.longitude,
      office.radius,
      threshold,
    ].every(Number.isFinite) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180 ||
    accuracy <= 0 ||
    accuracy > threshold
  )
    return false;
  const rad = (n: number) => (n * Math.PI) / 180;
  const h =
    Math.sin(rad(lat - office.latitude) / 2) ** 2 +
    Math.cos(rad(lat)) *
      Math.cos(rad(office.latitude)) *
      Math.sin(rad(lon - office.longitude) / 2) ** 2;
  return (
    6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(h))) + accuracy <=
    office.radius
  );
}
async function cleanImage(image: string) {
  if (
    image.length > 360000 ||
    !/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(image)
  )
    throw new Problem("invalid");
  try {
    const input = Buffer.from(image.substring(23), "base64");
    const pipeline = sharp(input, {
      limitInputPixels: 1920 * 1080,
      failOn: "error",
    });
    if ((await pipeline.metadata()).format !== "jpeg") throw new Error();
    return await pipeline
      .rotate()
      .resize({
        width: 640,
        height: 640,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 73 })
      .toBuffer();
  } catch {
    throw new Problem("invalid");
  }
}
export async function verifyPunch(c: Tx, a: Actor, id: string, f: Input) {
  const o = (
    await c.query(
      "SELECT geo,photo,accuracy,evidence_days FROM organisation FOR SHARE",
    )
  ).rows[0];
  const exempt = (
    await c.query("SELECT exempt FROM member WHERE id=$1", [a.id])
  ).rows[0].exempt;
  const geo = o.geo && f.mode === "office";
  if (exempt || (!geo && !o.photo)) return;
  let manual = f.verify !== "device",
    photo: Buffer | null = null;
  if (!manual && geo) {
    const office = f.office
      ? (
          await c.query(
            "SELECT latitude,longitude,radius FROM office WHERE id=$1",
            [f.office],
          )
        ).rows[0]
      : null;
    if (
      !office ||
      !f.lat ||
      !f.lon ||
      !f.accuracy ||
      !withinOffice(
        Number(f.lat),
        Number(f.lon),
        Number(f.accuracy),
        office,
        o.accuracy,
      )
    )
      manual = true;
  }
  if (!manual && o.photo) {
    if (f.image) photo = await cleanImage(f.image);
    else manual = true;
  }
  await c.query(
    "INSERT INTO verification VALUES($1,$2,$3,$4,$5,$6,now()+$7::int*interval '1 day')",
    [
      a.tenant,
      uid(),
      id,
      f.direction,
      manual ? "manual" : "verified",
      photo,
      o.evidence_days,
    ],
  );
}
export async function verificationPolicy(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin");
  const geo = f.geo === "on",
    photo = f.photo === "on";
  if ((geo || photo) && (f.reason ?? "").trim().length < 12)
    throw new Problem("invalid");
  const reason = z
    .string()
    .trim()
    .max(400)
    .parse(f.reason ?? "");
  await c.query(
    "UPDATE organisation SET geo=$1,photo=$2,justification=$3,accuracy=$4,evidence_days=$5,attendance_days=$6",
    [
      geo,
      photo,
      reason,
      z.coerce.number().int().min(5).max(2000).parse(f.accuracy),
      z.coerce.number().int().min(1).max(90).parse(f.evidence_days),
      z.coerce.number().int().min(30).max(3650).parse(f.attendance_days),
    ],
  );
  await audit(c, a, "verification.policy_updated", a.tenant);
}
export async function configureOffice(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin");
  const id = z.uuid().parse(f.id);
  if (![f.lat, f.lon, f.radius].every((s) => s?.trim()))
    throw new Problem("invalid");
  const r = await c.query(
    "UPDATE office SET latitude=$1,longitude=$2,radius=$3 WHERE id=$4",
    [
      z.coerce.number().min(-90).max(90).parse(f.lat),
      z.coerce.number().min(-180).max(180).parse(f.lon),
      z.coerce.number().int().min(10).max(5000).parse(f.radius),
      id,
    ],
  );
  if (!r.rowCount) throw new Problem("invalid");
  await audit(c, a, "office.boundary_updated", id);
}
export async function schedule(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin", "hr");
  const id = uid();
  if (f.kind === "shift") {
    const start = timeField.parse(f.start),
      end = timeField.parse(f.end);
    await c.query("INSERT INTO shift VALUES($1,$2,$3,$4,$5)", [
      a.tenant,
      id,
      nameField.parse(f.name),
      start,
      end,
    ]);
  } else if (f.kind === "holiday") {
    await c.query("INSERT INTO holiday VALUES($1,$2,$3)", [
      a.tenant,
      dayField.parse(f.day),
      nameField.parse(f.name),
    ]);
  } else throw new Problem("invalid");
  await audit(c, a, f.kind + ".created", f.kind === "shift" ? id : a.tenant);
}
export async function reviewEvidence(c: Tx, a: Actor, f: Input) {
  requireRole(a, "owner", "admin", "hr");
  const state = z.enum(["accepted", "flagged"]).parse(f.state),
    id = z.uuid().parse(f.id);
  const r = await c.query(
    `UPDATE verification v SET state=$1 FROM attendance e WHERE (v.tenant,v.entry)=(e.tenant,e.id) AND e.person<>$2 AND v.id=$3 AND v.state='manual'`,
    [state, a.id, id],
  );
  if (!r.rowCount) throw new Problem("forbidden");
  await audit(c, a, "verification." + state, id);
}
