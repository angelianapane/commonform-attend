import { PunchFields } from "./device";
import { DateTime } from "luxon";
import {
  ArrowRight,
  Clock3,
  MapPin,
  ShieldCheck,
  UsersRound,
  Inbox,
} from "lucide-react";
import type { Workspace } from "../lib/workspace";
import { status, type Entry } from "../lib/report";
import { Form, Button, type T } from "./ui";
export function hours(n: number) {
  return Math.floor(n / 60) + "h " + String(n % 60).padStart(2, "0") + "m";
}
export function mode(s: string, t: T) {
  return s === "remote"
    ? t("Remote", "Jarak jauh")
    : s === "field"
      ? t("Field", "Lapangan")
      : t("Office", "Kantor");
}
export function time(d: Date, zone: string, lang: string) {
  return DateTime.fromJSDate(d, { zone }).setLocale(lang).toFormat("HH:mm");
}
export function Records({
  rows,
  zone,
  lang,
  t,
}: {
  rows: Entry[];
  zone: string;
  lang: string;
  t: T;
}) {
  if (!rows.length)
    return (
      <p className="empty">
        {t(
          "No attendance recorded in this period.",
          "Belum ada kehadiran tercatat pada periode ini.",
        )}
      </p>
    );
  return (
    <div
      className="tablewrap"
      role="region"
      aria-label={t("Attendance register", "Daftar kehadiran")}
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            {[
              t("Person", "Pegawai"),
              t("Work date", "Tanggal kerja"),
              t("Clock in / out", "Masuk / pulang"),
              t("Workplace", "Lokasi kerja"),
              t("Net time", "Jam bersih"),
              t("Status", "Status"),
            ].map((v) => (
              <th key={v}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const s = status(r);
            return (
              <tr key={r.id}>
                <td>
                  <b>{r.name}</b>
                  <small>{r.department_name}</small>
                </td>
                <td>
                  {DateTime.fromISO(r.work_date)
                    .setLocale(lang)
                    .toFormat("dd LLL")}
                </td>
                <td>
                  {time(r.entered, r.zone || zone, lang)} –{" "}
                  {r.departed ? time(r.departed, r.zone || zone, lang) : "…"}
                </td>
                <td>
                  {mode(r.start_mode, t)}
                  {r.end_mode && r.end_mode !== r.start_mode
                    ? " → " + mode(r.end_mode, t)
                    : ""}
                </td>
                <td>{s.minutes === null ? "—" : hours(s.minutes)}</td>
                <td>
                  <span
                    className={"pill " + (s.late || s.early ? "amber" : "")}
                  >
                    {[
                      s.late ? t("Late", "Terlambat") : "",
                      s.early ? t("Early", "Pulang awal") : "",
                    ]
                      .filter(Boolean)
                      .join(" · ") ||
                      (r.departed
                        ? t("Complete", "Selesai")
                        : t("Clocked in", "Sudah masuk"))}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function Overview({ w, lang, t }: { w: Workspace; lang: string; t: T }) {
  const current = w.own,
    done = current?.departed,
    active = current && !done;
  const metric = w.daily.find((r) => r.day === w.today);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = DateTime.fromISO(w.today).minus({ days: 6 - i });
    return {
      label: d.setLocale(lang).toFormat("ccc"),
      n: w.daily.find((r) => r.day === d.toISODate())?.people ?? 0,
    };
  });
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <>
      <div className="feature-grid">
        <section className="punch">
          <div className="paneltitle">
            <span className="eyebrow">
              <Clock3 size={15} />
              {t("My attendance", "Kehadiran saya")}
            </span>
            <span className="dial-mini" aria-hidden="true">
              ◷
            </span>
          </div>
          <h2>
            {w.a.role === "auditor"
              ? t("Auditor access", "Akses auditor")
              : active
                ? t("You’re clocked in", "Anda sudah masuk")
                : done
                  ? t("Day complete", "Hari kerja selesai")
                  : t("Ready to clock in?", "Siap mulai kerja?")}
          </h2>
          <p>
            {w.a.role === "auditor"
              ? t(
                  "Review attendance records and audit events.",
                  "Tinjau rekaman kehadiran dan log audit.",
                )
              : active
                ? t("Started at ", "Mulai pukul ") +
                  time(current.entered, current.zone, lang)
                : done
                  ? t(
                      "Your work session has been saved.",
                      "Sesi kerja Anda telah tersimpan.",
                    )
                  : t(
                      "Choose where you’re working today.",
                      "Pilih lokasi kerja Anda hari ini.",
                    )}
          </p>
          {w.a.role !== "auditor" && !done ? (
            <Form op="punch">
              <input
                type="hidden"
                name="direction"
                value={active ? "out" : "in"}
              />
              <PunchFields
                offices={w.offices}
                geo={!w.a.exempt && w.o.geo}
                photo={!w.a.exempt && w.o.photo}
                id={lang === "id"}
                reason={w.o.justification}
                days={w.o.evidence_days}
              />
              <Button>
                {active
                  ? t("Clock out", "Catat pulang")
                  : t("Clock in", "Catat masuk")}
              </Button>
            </Form>
          ) : (
            <a className="quiet" href="/?view=history">
              {t("View history", "Lihat riwayat")} →
            </a>
          )}
          <div className="privacy">
            <ShieldCheck size={14} />
            {w.o.geo || w.o.photo
              ? t("Manual review available", "Tinjauan manual tersedia")
              : t(
                  "No photo or location collected",
                  "Tanpa pengumpulan foto atau lokasi",
                )}
          </div>
        </section>
        <section className="activity">
          <div className="paneltitle">
            <span className="eyebrow">
              {t("Attendance trend", "Tren kehadiran")}
            </span>
            <span className="muted">7 {t("days", "hari")}</span>
          </div>
          <h2>{t("Daily check-ins", "Kehadiran harian")}</h2>
          <div
            className="chart"
            aria-label={t("Check-ins per day", "Jumlah kehadiran per hari")}
          >
            {days.map((d, i) => (
              <div className={"chartcol " + (i === 6 ? "last" : "")} key={i}>
                <span>{d.n}</span>
                <div style={{ height: Math.max(2, (d.n / max) * 78) }} />
                <small>{d.label}</small>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="metrics">
        {[
          [
            UsersRound,
            t("Checked in today", "Masuk hari ini"),
            metric?.people ?? 0,
          ],
          [
            Clock3,
            t("Net time · last 7 days", "Jam bersih · 7 hari"),
            hours(w.daily.reduce((s, r) => s + r.minutes, 0)),
          ],
          [Inbox, t("Pending requests", "Pengajuan tertunda"), w.pending],
        ].map(([I, label, n], i) => {
          const Icon = I as typeof MapPin;
          return (
            <div key={i}>
              <span>
                <Icon size={16} />
                {String(label)}
              </span>
              <strong>{n.toString()}</strong>
            </div>
          );
        })}
      </div>
      <section className="panel">
        <div className="sectionhead">
          <h2>{t("Recent attendance", "Kehadiran terkini")}</h2>
          <a href="/?view=reports">
            {t("View report", "Lihat laporan")} <ArrowRight size={14} />
          </a>
        </div>
        <Records rows={w.rows.slice(0, 6)} t={t} zone={w.o.zone} lang={lang} />
      </section>
    </>
  );
}
