import { cookies } from "next/headers";
import { transaction, actorFor, audit } from "../../lib/db";
export async function GET() {
  const raw = (await cookies()).get("cf_session")?.value;
  return transaction(async (c) => {
    const a = await actorFor(c, raw);
    if (!a) return new Response(null, { status: 401 });
    const query = async (sql: string) => (await c.query(sql, [a.id])).rows;
    const data = {
      person: a,
      email: (await query("SELECT email FROM identity WHERE id=$1"))[0].email,
      attendance: await query(
        "SELECT * FROM attendance WHERE person=$1 ORDER BY entered",
      ),
      requests: await query(
        "SELECT * FROM request WHERE person=$1 ORDER BY created",
      ),
      erasure: await query("SELECT * FROM erasure WHERE person=$1"),
      allowances: await query(
        "SELECT category,year,days FROM leave_allowance WHERE person=$1",
      ),
      evidence: await query(
        "SELECT v.id,v.direction,v.state,v.expires,CASE WHEN v.photo IS NOT NULL AND v.expires>now() THEN '/evidence/' || v.id::text END AS download_path FROM verification v JOIN attendance e ON (v.tenant,v.entry)=(e.tenant,e.id) WHERE e.person=$1",
      ),
    };
    await audit(c, a, "personal_data.exported");
    return Response.json(data, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'attachment; filename="my-attendance-data.json"',
      },
    });
  });
}
