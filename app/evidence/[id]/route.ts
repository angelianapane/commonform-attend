import { cookies } from "next/headers";
import { z } from "zod";
import { transaction, actorFor, audit } from "../../../lib/db";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params,
    raw = (await cookies()).get("cf_session")?.value;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  return transaction(async (c) => {
    const a = await actorFor(c, raw);
    if (!a) return new Response(null, { status: 401 });
    const row = (
      await c.query(
        `SELECT v.photo FROM verification v JOIN attendance e ON (v.tenant,v.entry)=(e.tenant,e.id) WHERE v.id=$1 AND (e.person=$2 OR $3) AND v.expires>now() AND v.photo IS NOT NULL`,
        [id, a.id, ["owner", "admin", "hr"].includes(a.role)],
      )
    ).rows[0];
    if (!row) return new Response(null, { status: 404 });
    await audit(c, a, "evidence.viewed", id);
    return new Response(new Uint8Array(row.photo), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'inline; filename="verification.jpg"',
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
