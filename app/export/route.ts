import { cookies } from "next/headers";
import { transaction, actorFor, audit } from "../../lib/db";
import { entries, toCsv } from "../../lib/report";
import { range } from "../../lib/core";
export async function GET(req: Request) {
  const raw = (await cookies()).get("cf_session")?.value;
  const p = new URL(req.url).searchParams;
  return transaction(async (c) => {
    const actor = await actorFor(c, raw);
    if (!actor) return new Response("Sign in required", { status: 401 });
    const zone = (await c.query("SELECT zone FROM organisation")).rows[0].zone;
    let dates;
    try {
      dates = range(
        zone,
        p.get("period") ?? "week",
        p.get("date") || undefined,
      );
    } catch {
      return new Response("Invalid date", { status: 400 });
    }
    const rows = await entries(
      c,
      actor,
      dates.from,
      dates.until,
      p.get("personal") === "1",
      0,
      25001,
    );
    if (rows.length > 25000)
      return new Response("Choose a shorter reporting period", { status: 422 });
    await audit(c, actor, "report.exported");
    return new Response(toCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Content-Disposition":
          'attachment; filename="attendance-' + dates.from + '.csv"',
      },
    });
  });
}
