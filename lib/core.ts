import { DateTime } from "luxon";
import { z } from "zod";
export const roles = [
  "owner",
  "admin",
  "hr",
  "supervisor",
  "employee",
  "auditor",
] as const;
export type Role = (typeof roles)[number];
export type Actor = {
  id: string;
  tenant: string;
  name: string;
  role: Role;
  department: string | null;
  active: boolean;
  exempt?: boolean;
};
export class Problem extends Error {}
export function requireRole(actor: Actor, ...allowed: Role[]) {
  if (!allowed.includes(actor.role)) throw new Problem("forbidden");
}
export const nameField = z.string().trim().min(1).max(90);
export const emailField = z
  .email()
  .max(254)
  .transform((x) => x.toLowerCase());
export const passwordField = z.string().min(12).max(128);
export const zoneField = z
  .string()
  .max(80)
  .refine((s) => DateTime.now().setZone(s).isValid);
export const dayField = z.iso.date();
export const timeField = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const modeField = z.enum(["office", "remote", "field"]);
export function plan(
  at: Date,
  zone: string,
  start: string,
  end: string,
  flexible: boolean,
) {
  const local = DateTime.fromJSDate(at, { zone });
  const workDate = local.toISODate()!;
  if (flexible) return { workDate, plannedStart: null, plannedEnd: null };
  let day = local.startOf("day");
  const s = start.slice(0, 5),
    e = end.slice(0, 5);
  if (e <= s && local.toFormat("HH:mm") < e) day = day.minus({ days: 1 });
  const [sh, sm] = s.split(":").map(Number),
    [eh, em] = e.split(":").map(Number);
  const plannedStart = day.set({ hour: sh, minute: sm });
  const plannedEnd = day
    .plus({ days: e <= s ? 1 : 0 })
    .set({ hour: eh, minute: em });
  return {
    workDate: day.toISODate()!,
    plannedStart: plannedStart.toJSDate(),
    plannedEnd: plannedEnd.toJSDate(),
  };
}
export function totalMinutes(start: Date, end: Date | null, unpaid: number) {
  return end === null
    ? null
    : Math.max(
        0,
        Math.floor((end.getTime() - start.getTime()) / 60000) - unpaid,
      );
}
export function csvCell(value: unknown) {
  let s = String(value ?? "");
  if (/^[\s]*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function range(zone: string, period: string, anchor?: string) {
  const day = anchor
    ? DateTime.fromISO(dayField.parse(anchor), { zone })
    : DateTime.now().setZone(zone);
  const unit = period === "month" ? "month" : period === "day" ? "day" : "week";
  return {
    from: day.startOf(unit).toISODate()!,
    until: day.endOf(unit).toISODate()!,
  };
}
