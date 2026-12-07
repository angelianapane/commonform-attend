import type { Actor } from "./core.ts";
import { totalMinutes, csvCell } from "./core.ts";
import type { Tx } from "./db.ts";
export type Entry = {
  id: string;
  person: string;
  name: string;
  department_name: string | null;
  work_date: string;
  zone: string;
  entered: Date;
  departed: Date | null;
  start_mode: string;
  end_mode: string | null;
  planned_start: Date | null;
  planned_end: Date | null;
  grace: number;
  break_minutes: number;
};
export async function entries(
  c: Tx,
  a: Actor,
  from: string,
  until: string,
  personal = false,
  offset = 0,
  limit = 51,
): Promise<Entry[]> {
  const self = personal || a.role === "employee";
  return (
    await c.query(
      `SELECT t.*, t.work_date::text AS work_date,m.name,d.name AS department_name FROM attendance t
 JOIN member m ON (m.tenant,m.id)=(t.tenant,t.person)
 LEFT JOIN department d ON (m.tenant,m.department)=(d.tenant,d.id)
 WHERE t.work_date BETWEEN $1 AND $2 AND (NOT $3 OR t.person=$4) AND (NOT $5 OR m.department=$6)
 ORDER BY t.entered DESC,t.id LIMIT $7 OFFSET $8`,
      [
        from,
        until,
        self,
        a.id,
        !self && a.role === "supervisor",
        a.department,
        limit,
        offset,
      ],
    )
  ).rows;
}
export function status(r: Entry) {
  return {
    minutes: totalMinutes(r.entered, r.departed, r.break_minutes),
    late: !!r.planned_start && +r.entered > +r.planned_start + r.grace * 60000,
    early: !!r.planned_end && !!r.departed && +r.departed < +r.planned_end,
  };
}
export function toCsv(rows: Entry[]) {
  const lines = [
    [
      "Work date",
      "Person",
      "Department",
      "Clock in (UTC)",
      "Clock out (UTC)",
      "Arrival mode",
      "Departure mode",
      "Net minutes",
      "Late",
      "Early",
    ],
  ];
  for (const r of rows) {
    const s = status(r);
    lines.push([
      r.work_date,
      r.name,
      r.department_name ?? "",
      r.entered.toISOString(),
      r.departed?.toISOString() ?? "",
      r.start_mode,
      r.end_mode ?? "",
      s.minutes === null ? "" : String(s.minutes),
      String(s.late),
      String(s.early),
    ]);
  }
  return (
    "\uFEFF" + lines.map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n"
  );
}
