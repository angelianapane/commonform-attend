import { DateTime } from "luxon";
import { transaction, actorFor } from "./db.ts";
import { range } from "./core.ts";
import { entries } from "./report.ts";
import { currentPlan } from "./service.ts";
export type Query = Record<string, string | undefined>;
export async function workspace(raw: string | undefined, q: Query) {
  return transaction(async (c) => {
    const a = await actorFor(c, raw);
    if (!a) return null;
    const o = (await c.query("SELECT * FROM organisation")).rows[0];
    const today = DateTime.now().setZone(o.zone);
    const manage = ["owner", "admin", "hr"].includes(a.role);
    const views = [
      "overview",
      "history",
      "reports",
      "requests",
      ...(manage ? ["people", "settings"] : []),
      ...(["owner", "admin", "auditor"].includes(a.role) ? ["audit"] : []),
    ];
    const view = views.includes(q.view ?? "") ? q.view! : "overview";
    const period = ["day", "month"].includes(q.period ?? "")
      ? q.period!
      : "week";
    let dates;
    try {
      dates = range(o.zone, period, q.date);
    } catch {
      dates = range(o.zone, period);
    }
    const page = Math.min(100000, Math.max(1, Number(q.page) || 1)) | 0;
    const rows = await entries(
      c,
      a,
      dates.from,
      dates.until,
      view === "history",
      (page - 1) * 50,
    );
    const { workDate } = await currentPlan(c, a.id, o, today.toJSDate());
    const own = (
      await c.query(
        "SELECT * FROM attendance WHERE person=$1 AND (work_date=$2 OR departed IS NULL) ORDER BY (departed IS NULL) DESC, entered DESC LIMIT 1",
        [a.id, workDate],
      )
    ).rows[0];
    const offices = (await c.query("SELECT id,name FROM office ORDER BY name"))
      .rows;
    const deps = manage
      ? (await c.query("SELECT id,name FROM department ORDER BY name")).rows
      : [];
    const members =
      view === "people"
        ? (
            await c.query(
              "SELECT m.*,d.name AS team FROM member m LEFT JOIN department d ON (m.tenant,m.department)=(d.tenant,d.id) ORDER BY m.name",
            )
          ).rows
        : [];
    const filter = "(NOT $1 OR m.id=$2) AND (NOT $3 OR m.department=$4)";
    const args = [
      a.role === "employee",
      a.id,
      a.role === "supervisor",
      a.department,
    ];
    const daily = (
      await c.query(
        `SELECT t.work_date::text AS day,count(*)::int AS people,count(*) FILTER (WHERE departed IS NULL)::int AS open,
  coalesce(sum(greatest(0,floor(extract(epoch FROM (departed-entered))/60)-break_minutes)) FILTER(WHERE departed IS NOT NULL),0)::int AS minutes
  FROM attendance t JOIN member m ON (m.tenant,m.id)=(t.tenant,t.person) WHERE ${filter} AND work_date BETWEEN $5 AND $6 GROUP BY work_date`,
        [...args, today.minus({ days: 6 }).toISODate(), today.toISODate()],
      )
    ).rows;
    const departments =
      view === "reports"
        ? (
            await c.query(
              `SELECT coalesce(d.name,'—') AS name,count(*)::int AS shifts,coalesce(sum(greatest(0,floor(extract(epoch FROM (departed-entered))/60)-break_minutes)) FILTER(WHERE departed IS NOT NULL),0)::int AS minutes FROM attendance t JOIN member m ON (t.tenant,t.person)=(m.tenant,m.id) LEFT JOIN department d ON (d.tenant,d.id)=(m.tenant,m.department) WHERE ${filter} AND work_date BETWEEN $5 AND $6 GROUP BY d.name ORDER BY minutes DESC`,
              [...args, dates.from, dates.until],
            )
          ).rows
        : [];
    const requestFilter =
      "(r.person=$2 OR ((NOT $1) AND (NOT $3 OR m.department=$4)))";
    const requestArgs = [
      a.role === "employee" || a.role === "auditor",
      ...args.slice(1),
    ];
    const requests =
      view === "requests"
        ? (
            await c.query(
              `SELECT r.*,r.first_day::text,r.last_day::text,m.name,k.name AS category_name,e.zone AS entry_zone FROM request r JOIN member m ON (m.tenant,m.id)=(r.tenant,r.person) LEFT JOIN leave_category k ON (k.tenant,k.id)=(r.tenant,r.category) LEFT JOIN attendance e ON (e.tenant,e.id)=(r.tenant,r.entry) WHERE ${requestFilter} ORDER BY created DESC LIMIT 100`,
              requestArgs,
            )
          ).rows
        : [];
    const pending = (
      await c.query(
        `SELECT count(*)::int AS n FROM request r JOIN member m ON (m.tenant,m.id)=(r.tenant,r.person) WHERE ${requestFilter} AND r.state='pending'`,
        requestArgs,
      )
    ).rows[0].n;
    const categories = ["requests", "settings", "people"].includes(view)
      ? (
          await c.query(
            `SELECT k.*,coalesce(b.days,k.annual_days)-coalesce((SELECT sum(r.last_day-r.first_day+1) FROM request r WHERE r.state='approved' AND r.category=k.id AND r.person=$1 AND extract(year FROM r.first_day)=$2),0) AS remaining FROM leave_category k LEFT JOIN leave_allowance b ON b.tenant=k.tenant AND b.category=k.id AND b.person=$1 AND b.year=$2 ORDER BY k.name`,
            [a.id, today.year],
          )
        ).rows
      : [];
    const recentOwn =
      view === "requests"
        ? (
            await c.query(
              "SELECT id,work_date::text,zone FROM attendance WHERE person=$1 ORDER BY entered DESC LIMIT 60",
              [a.id],
            )
          ).rows
        : [];
    const shifts = manage
      ? (await c.query("SELECT * FROM shift ORDER BY name")).rows
      : [];
    const holidays =
      view === "settings"
        ? (
            await c.query(
              "SELECT day::text,name FROM holiday ORDER BY day DESC LIMIT 100",
            )
          ).rows
        : [];
    const evidence =
      view === "requests"
        ? (
            await c.query(
              `SELECT v.id,v.direction,v.state,(v.photo IS NOT NULL AND v.expires>now()) AS has_photo,e.person,e.work_date::text,m.name FROM verification v JOIN attendance e ON (v.tenant,v.entry)=(e.tenant,e.id) JOIN member m ON (e.tenant,e.person)=(m.tenant,m.id) WHERE e.person=$1 OR $2 ORDER BY e.entered DESC LIMIT 100`,
              [a.id, manage],
            )
          ).rows
        : [];
    const erasures =
      view === "requests"
        ? (
            await c.query(
              "SELECT r.id,r.state,m.name FROM erasure r JOIN member m ON (m.tenant,m.id)=(r.tenant,r.person) WHERE r.person=$1 OR $2 ORDER BY r.created DESC LIMIT 100",
              [a.id, a.role === "owner"],
            )
          ).rows
        : [];
    const logs =
      view === "audit"
        ? (
            await c.query(
              "SELECT l.*,m.name FROM audit l JOIN member m ON (m.tenant,m.id)=(l.tenant,l.actor) ORDER BY l.id DESC LIMIT 100",
            )
          ).rows
        : [];
    return {
      departments,
      erasures,
      shifts,
      holidays,
      evidence,
      a,
      o,
      view,
      views,
      period,
      page,
      dates,
      rows,
      own,
      offices,
      deps,
      members,
      daily,
      requests,
      pending,
      categories,
      recentOwn,
      logs,
      today: today.toISODate()!,
    };
  });
}
export type Workspace = NonNullable<Awaited<ReturnType<typeof workspace>>>;
