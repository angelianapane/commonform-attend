import {
  Clock3,
  LayoutDashboard,
  CalendarDays,
  UsersRound,
  ChartNoAxesColumn,
  SlidersHorizontal,
  ListChecks,
  BookOpen,
  LogOut,
  ArrowUpRight,
} from "lucide-react";
import type { Role } from "../lib/core";
export type T = (en: string, id: string) => string;
export const translate =
  (lang: string): T =>
  (en, id) =>
    lang === "id" ? id : en;
export function Brand() {
  return (
    <div className="brand">
      <span className="mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span>
        Commonform <b>Attend</b>
      </span>
    </div>
  );
}
export const menu = {
  overview: [LayoutDashboard, "Overview", "Ringkasan"],
  history: [Clock3, "My history", "Riwayat saya"],
  requests: [ListChecks, "Requests", "Pengajuan"],
  people: [UsersRound, "People", "Pegawai"],
  reports: [ChartNoAxesColumn, "Reports", "Laporan"],
  settings: [SlidersHorizontal, "Settings", "Pengaturan"],
  audit: [BookOpen, "Audit log", "Log audit"],
} as const;
export function roleText(role: Role, t: T) {
  return {
    owner: t("Owner", "Pemilik"),
    admin: t("Administrator", "Administrator"),
    hr: t("HR manager", "Manajer SDM"),
    supervisor: t("Supervisor", "Penyelia"),
    employee: t("Employee", "Pegawai"),
    auditor: t("Auditor", "Auditor"),
  }[role];
}
export function Sidebar({
  views,
  view,
  name,
  role,
  org,
  t,
}: {
  views: string[];
  view: string;
  name: string;
  role: Role;
  org: string;
  t: T;
}) {
  return (
    <aside>
      <Brand />
      <div className="org">
        <span className="orgmark">{org.slice(0, 1)}</span>
        <div>
          <small>{t("Organisation", "Organisasi")}</small>
          <strong>{org}</strong>
        </div>
      </div>
      <nav tabIndex={0} aria-label={t("Workspace", "Ruang kerja")}>
        {Object.entries(menu)
          .filter(([k]) => views.includes(k))
          .map(([k, [Icon, en, id]]) => (
            <a
              key={k}
              href={"/?view=" + k}
              aria-current={view === k ? "page" : undefined}
            >
              <Icon size={18} />
              {t(en, id)}
            </a>
          ))}
      </nav>
      <div className="account">
        <span className="avatar">
          {name
            .split(" ")
            .map((n) => n[0])
            .slice(0, 2)
            .join("")}
        </span>
        <div>
          <b>{name}</b>
          <small>{roleText(role, t)}</small>
        </div>
        <form method="post" action="/actions/logout">
          <button className="icon" aria-label={t("Sign out", "Keluar")}>
            <LogOut size={16} />
          </button>
        </form>
      </div>
    </aside>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label>
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Form({
  op,
  children,
}: {
  op: string;
  children: React.ReactNode;
}) {
  return (
    <form method="post" action={"/actions/" + op} className="form">
      {children}
    </form>
  );
}
export function Caption({ children }: { children: React.ReactNode }) {
  return <div className="caption">{children}</div>;
}
export function Button({ children }: { children: React.ReactNode }) {
  return (
    <button className="btn">
      {children}
      <ArrowUpRight size={15} />
    </button>
  );
}
export function DateLine({ date, lang }: { date: string; lang: string }) {
  return (
    <span className="date">
      <CalendarDays size={16} />
      {new Intl.DateTimeFormat(lang, {
        dateStyle: "full",
        timeZone: "UTC",
      }).format(new Date(date + "T12:00:00Z"))}
    </span>
  );
}
export function Notice({
  error,
  ok,
  t,
}: {
  error?: string;
  ok?: string;
  t: T;
}) {
  if (!error && !ok) return null;
  const messages: Record<string, string> = {
    invalid: t(
      "Check the fields and try again.",
      "Periksa isian lalu coba kembali.",
    ),
    credentials: t(
      "Check your credentials or invitation.",
      "Periksa kredensial atau undangan Anda.",
    ),
    limited: t(
      "Too many attempts. Try again in ten minutes.",
      "Terlalu banyak percobaan. Coba lagi dalam sepuluh menit.",
    ),
    forbidden: t(
      "Your role cannot perform this action.",
      "Peran Anda tidak memiliki izin ini.",
    ),
    duplicate: t(
      "This attendance action has already been recorded or is unavailable.",
      "Aksi kehadiran sudah tercatat atau tidak tersedia.",
    ),
    balance: t(
      "Leave overlaps or exceeds the annual allowance.",
      "Cuti bertumpang tindih atau melebihi kuota tahunan.",
    ),
    conflict: t(
      "A matching record already exists or was already reviewed.",
      "Data sudah tersedia atau telah ditinjau.",
    ),
  };
  return (
    <p
      role={error ? "alert" : "status"}
      className={"notice " + (error ? "err" : "")}
    >
      {error
        ? (messages[error] ??
          t(
            "Unable to save. Please try again.",
            "Gagal menyimpan. Silakan coba kembali.",
          ))
        : t("Saved successfully.", "Berhasil disimpan.")}
    </p>
  );
}
export function Lang({ lang }: { lang: string }) {
  return (
    <form method="post" action="/language">
      <button
        className="linkbtn"
        name="lang"
        value={lang === "id" ? "en" : "id"}
        lang={lang === "id" ? "en" : "id"}
      >
        {lang === "id" ? "English" : "Bahasa Indonesia"}
      </button>
    </form>
  );
}
