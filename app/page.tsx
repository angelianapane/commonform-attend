import { cookies } from "next/headers";
import { Download, ChevronRight } from "lucide-react";
import { workspace, type Query } from "../lib/workspace";
import { digest } from "../lib/db";
import { Sidebar, translate, DateLine, Notice, Field, menu, Lang } from "./ui";
import { Auth } from "./auth";
import { Overview, Records, hours } from "./overview";
import { People, Settings } from "./admin";
import { Requests } from "./requests";
export const dynamic = "force-dynamic";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const q = await searchParams,
    jar = await cookies(),
    raw = jar.get("cf_session")?.value;
  const w = raw ? await workspace(raw, q) : null;
  const lang = jar.get("cf_lang")?.value ?? w?.o.locale ?? "en",
    t = translate(lang);
  if (!w) return <Auth screen={q.screen} lang={lang} t={t} error={q.error} />;
  const [, en, id] = menu[w.view as keyof typeof menu];
  const title =
    w.view === "overview"
      ? t("Attendance overview", "Ringkasan kehadiran")
      : t(en, id);
  const report = w.view === "reports" || w.view === "history";
  const invite = jar.get("cf_invite")?.value.split(".");
  const params = new URLSearchParams({
    view: w.view,
    period: w.period,
    date: w.dates.from,
  });
  return (
    <div className="shell" lang={lang}>
      <a className="skip" href="#main">
        {t("Skip to content", "Lewati ke konten")}
      </a>
      <Sidebar
        views={w.views}
        view={w.view}
        name={w.a.name}
        role={w.a.role}
        org={w.o.name}
        t={t}
      />
      <main id="main" className="workspace">
        <header className="topbar">
          <span>
            {t("Workspace", "Ruang kerja")} <ChevronRight size={13} />{" "}
            <b>{t(en, id)}</b>
          </span>
          <Lang lang={lang} />
        </header>
        <div className="content">
          <div className="pagehead">
            <div>
              <div className="eyebrow forest">{w.o.name}</div>
              <h1>{title}</h1>
            </div>
            <DateLine date={w.today} lang={lang} />
          </div>
          <Notice error={q.error} ok={q.ok} t={t} />
          {w.view === "overview" && <Overview w={w} lang={lang} t={t} />}
          {w.view === "people" && (
            <People
              w={w}
              t={t}
              code={invite?.[0] === digest(raw!) ? invite[1] : undefined}
            />
          )}
          {w.view === "settings" && <Settings w={w} t={t} />}
          {w.view === "requests" && <Requests w={w} t={t} />}
          {report && (
            <section className="panel">
              <div className="sectionhead">
                <h2>{t("Attendance register", "Daftar kehadiran")}</h2>
                <a
                  href={
                    "/print?" +
                    params +
                    (w.view === "history" ? "&personal=1" : "")
                  }
                >
                  {t("Printable report", "Laporan cetak")}
                </a>
                <a
                  className="outline"
                  href={
                    "/export?" +
                    params +
                    (w.view === "history" ? "&personal=1" : "")
                  }
                >
                  <Download size={15} />
                  CSV
                </a>
              </div>
              <form className="filters" method="get">
                <input type="hidden" name="view" value={w.view} />
                <Field label={t("Period", "Periode")}>
                  <select name="period" defaultValue={w.period}>
                    <option value="day">{t("Daily", "Harian")}</option>
                    <option value="week">{t("Weekly", "Mingguan")}</option>
                    <option value="month">{t("Monthly", "Bulanan")}</option>
                  </select>
                </Field>
                <Field label={t("Date within period", "Tanggal dalam periode")}>
                  <input
                    type="date"
                    name="date"
                    defaultValue={
                      q.date && /^\d{4}-\d{2}-\d{2}$/.test(q.date)
                        ? q.date
                        : w.today
                    }
                  />
                </Field>
                <button className="outline">{t("Apply", "Terapkan")}</button>
              </form>
              <p>
                {w.dates.from} — {w.dates.until} · {w.o.zone}
              </p>
              <Records
                rows={w.rows.slice(0, 50)}
                zone={w.o.zone}
                lang={lang}
                t={t}
              />
              <div className="pagination">
                {w.page > 1 && (
                  <a href={"/?" + params + "&page=" + (w.page - 1)}>
                    ← {t("Previous", "Sebelumnya")}
                  </a>
                )}
                {w.rows.length > 50 && (
                  <a href={"/?" + params + "&page=" + (w.page + 1)}>
                    {t("Next", "Berikutnya")} →
                  </a>
                )}
              </div>
            </section>
          )}
          {w.view === "reports" && w.departments.length > 0 && (
            <section className="panel">
              <h2>{t("Department totals", "Ringkasan departemen")}</h2>
              <table>
                <thead>
                  <tr>
                    <th>{t("Department", "Departemen")}</th>
                    <th>{t("Sessions", "Sesi")}</th>
                    <th>{t("Net time", "Jam bersih")}</th>
                  </tr>
                </thead>
                <tbody>
                  {w.departments.map((d) => (
                    <tr key={d.name}>
                      <td>{d.name}</td>
                      <td>{d.shifts}</td>
                      <td>{hours(d.minutes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
          {w.view === "audit" && (
            <section className="panel">
              <h2>
                {t(
                  "Latest administrative and attendance events",
                  "Aktivitas administrasi dan kehadiran terakhir",
                )}
              </h2>
              <div
                className="tablewrap"
                tabIndex={0}
                role="region"
                aria-label={t("Audit events", "Peristiwa audit")}
              >
                <table>
                  <thead>
                    <tr>
                      {[
                        t("Time", "Waktu"),
                        t("Person", "Pegawai"),
                        t("Event", "Peristiwa"),
                        t("Record", "Rekaman"),
                      ].map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {w.logs.map((l) => (
                      <tr key={l.id}>
                        <td>
                          {l.at.toLocaleString(lang, { timeZone: w.o.zone })}
                        </td>
                        <td>{l.name}</td>
                        <td>{l.action}</td>
                        <td>{l.target?.slice(0, 8)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <footer>
            Commonform Attend <span>Time matters. People matter more.</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
