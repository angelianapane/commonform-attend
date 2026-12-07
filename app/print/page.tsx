import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { transaction, actorFor } from "../../lib/db";
import { entries } from "../../lib/report";
import { range } from "../../lib/core";
import { Records } from "../overview";
import { translate } from "../ui";
import { PrintButton } from "./print-button";
export default async function PrintReport({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const q = await searchParams,
    jar = await cookies();
  const data = await transaction(async (c) => {
    const a = await actorFor(c, jar.get("cf_session")?.value);
    if (!a) return null;
    const o = (await c.query("SELECT * FROM organisation")).rows[0];
    let dates;
    try {
      dates = range(o.zone, q.period, q.date);
    } catch {
      dates = range(o.zone, "week");
    }
    return {
      o,
      dates,
      rows: await entries(
        c,
        a,
        dates.from,
        dates.until,
        q.personal === "1",
        0,
        25001,
      ),
    };
  });
  if (!data) redirect("/");
  const { o, dates, rows } = data,
    lang = jar.get("cf_lang")?.value ?? o.locale,
    t = translate(lang);
  return (
    <main className="printpage" lang={lang}>
      <h1>{t("Attendance report", "Laporan kehadiran")}</h1>
      <p>
        {o.name} · {dates.from} — {dates.until} · {o.zone}
      </p>
      {rows.length > 25000 ? (
        <p>
          {t(
            "Select a shorter date range.",
            "Pilih periode yang lebih singkat.",
          )}
        </p>
      ) : (
        <>
          <PrintButton label={t("Print report", "Cetak laporan")} />
          <Records rows={rows} t={t} zone={o.zone} lang={lang} />
        </>
      )}
    </main>
  );
}
