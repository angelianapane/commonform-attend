import { PolicyExtras } from "./policy";
import { Field, Form, Button, roleText, type T } from "./ui";
import { roles, type Role } from "../lib/core";
import type { Workspace } from "../lib/workspace";
type Props = { w: Workspace; t: T };
function Teams({ w, t, def }: { w: Workspace; t: T; def?: string }) {
  return (
    <Field label={t("Department", "Departemen")}>
      <select name="department" defaultValue={def ?? ""}>
        <option value="">—</option>
        {w.deps.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
    </Field>
  );
}
function RoleSelect({ w, t, def }: { w: Workspace; t: T; def?: Role }) {
  return (
    <Field label={t("Role", "Peran")}>
      <select name="role" defaultValue={def ?? "employee"}>
        {roles
          .filter(
            (r) =>
              r !== "owner" &&
              (w.a.role === "owner" ||
                (r !== "admin" && (w.a.role === "admin" || r === "employee"))),
          )
          .map((r) => (
            <option value={r} key={r}>
              {roleText(r, t)}
            </option>
          ))}
      </select>
    </Field>
  );
}
export function People({ w, t, code }: Props & { code?: string }) {
  return (
    <>
      <section className="panel">
        <h2>{t("Invite a colleague", "Undang rekan kerja")}</h2>
        <Form op="invite">
          <div className="inputs">
            <Field label={t("Full name", "Nama lengkap")}>
              <input name="name" required maxLength={90} />
            </Field>
            <Field label="Email">
              <input name="email" type="email" required />
            </Field>
            <Teams w={w} t={t} />
            <RoleSelect w={w} t={t} />
          </div>
          <Button>{t("Create invitation", "Buat undangan")}</Button>
        </Form>
        {code && (
          <div className="notice">
            <b>
              {t(
                "Share this code privately. Valid for 24 hours.",
                "Bagikan kode ini secara pribadi. Berlaku 24 jam.",
              )}
            </b>
            <code>{code}</code>
          </div>
        )}
      </section>
      <section className="panel">
        <h2>{t("Team directory", "Direktori tim")}</h2>
        {w.members.map((m) => (
          <details key={m.id}>
            <summary>
              <b>{m.name}</b>
              <span>
                {roleText(m.role, t)} · {m.team ?? "—"} ·{" "}
                {m.active ? t("Active", "Aktif") : t("Inactive", "Nonaktif")}
              </span>
            </summary>
            {m.id !== w.a.id &&
              m.role !== "owner" &&
              (w.a.role === "owner" ||
                (m.role !== "admin" &&
                  (w.a.role === "admin" || m.role === "employee"))) && (
                <Form op="member">
                  <input type="hidden" name="id" value={m.id} />
                  <div className="inputs">
                    <Field label={t("Full name", "Nama lengkap")}>
                      <input name="name" required defaultValue={m.name} />
                    </Field>
                    <Teams w={w} t={t} def={m.department} />
                    <RoleSelect w={w} t={t} def={m.role} />
                    <Field label={t("Assigned shift", "Sif pegawai")}>
                      <select name="shift" defaultValue={m.shift_id ?? ""}>
                        <option value="">—</option>
                        {w.shifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <label className="check">
                      <input
                        name="exempt"
                        type="checkbox"
                        defaultChecked={m.exempt}
                      />
                      {t("Exempt from verification", "Bebas verifikasi")}
                    </label>
                    <Field label="Status">
                      <select name="active" defaultValue={String(m.active)}>
                        <option value="true">{t("Active", "Aktif")}</option>
                        <option value="false">
                          {t("Inactive", "Nonaktif")}
                        </option>
                      </select>
                    </Field>
                  </div>
                  <Button>{t("Save changes", "Simpan perubahan")}</Button>
                </Form>
              )}
          </details>
        ))}
      </section>
      {w.members.some((m) => m.id !== w.a.id) && (
        <section className="panel">
          <h2>{t("Annual leave allowance", "Kuota cuti tahunan")}</h2>
          <Form op="allowance">
            <div className="inputs">
              <Field label={t("Person", "Pegawai")}>
                <select name="person">
                  {w.members
                    .filter((m) => m.id !== w.a.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label={t("Category", "Kategori")}>
                <select name="category">
                  {w.categories.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("Year", "Tahun")}>
                <input
                  type="number"
                  name="year"
                  defaultValue={w.today.slice(0, 4)}
                  min={1970}
                  max={2200}
                  required
                />
              </Field>
              <Field label={t("Allowance (days)", "Kuota (hari)")}>
                <input type="number" name="days" min={0} max={366} required />
              </Field>
            </div>
            <Button>{t("Save allowance", "Simpan kuota")}</Button>
          </Form>
        </section>
      )}
    </>
  );
}
export function Settings({ w, t }: Props) {
  const o = w.o;
  return (
    <>
      {["owner", "admin"].includes(w.a.role) && (
        <section className="panel">
          <h2>{t("Attendance policy", "Kebijakan kehadiran")}</h2>
          <Form op="policy">
            <div className="inputs">
              <Field label={t("Organisation name", "Nama organisasi")}>
                <input name="name" defaultValue={o.name} required />
              </Field>
              <Field label={t("Time zone", "Zona waktu")}>
                <input name="zone" defaultValue={o.zone} required />
              </Field>
              <Field label={t("Default language", "Bahasa utama")}>
                <select name="locale" defaultValue={o.locale}>
                  <option value="en">English</option>
                  <option value="id">Bahasa Indonesia</option>
                </select>
              </Field>
              <Field
                label={t(
                  "Working days (Mon=1, Sun=7)",
                  "Hari kerja (Sen=1, Min=7)",
                )}
              >
                <input
                  name="workdays"
                  required
                  defaultValue={o.weekdays.join(",")}
                />
              </Field>
              <Field label={t("Shift starts", "Mulai sif")}>
                <input
                  type="time"
                  name="start"
                  defaultValue={o.start_time.slice(0, 5)}
                  required
                />
              </Field>
              <Field label={t("Shift ends", "Selesai sif")}>
                <input
                  type="time"
                  name="end"
                  defaultValue={o.end_time.slice(0, 5)}
                  required
                />
              </Field>
              <Field
                label={t("Arrival grace (minutes)", "Toleransi masuk (menit)")}
              >
                <input
                  type="number"
                  name="grace"
                  min="0"
                  max="120"
                  defaultValue={o.grace}
                  required
                />
              </Field>
              <Field
                label={t(
                  "Unpaid break (minutes)",
                  "Istirahat tidak dibayar (menit)",
                )}
              >
                <input
                  type="number"
                  name="rest"
                  min="0"
                  max="240"
                  defaultValue={o.break_minutes}
                  required
                />
              </Field>
            </div>
            <label className="check">
              <input
                type="checkbox"
                name="flexible"
                defaultChecked={o.flexible}
              />
              {t(
                "Flexible hours (skip late and early flags)",
                "Jam fleksibel (tanpa penanda terlambat dan pulang awal)",
              )}
            </label>
            <Button>{t("Save policy", "Simpan kebijakan")}</Button>
          </Form>
        </section>
      )}
      <div className="two">
        {(["department", "office"] as const).map((k) => (
          <section className="panel" key={k}>
            <h2>
              {k === "office"
                ? t("Offices", "Kantor")
                : t("Departments", "Departemen")}
            </h2>
            <ul>
              {(k === "office" ? w.offices : w.deps).map((x) => (
                <li key={x.id}>{x.name}</li>
              ))}
            </ul>
            <Form op="unit">
              <input type="hidden" name="kind" value={k} />
              <Field label={t("New name", "Nama baru")}>
                <input name="name" required />
              </Field>
              <Button>{t("Add", "Tambah")}</Button>
            </Form>
          </section>
        ))}
      </div>
      <section className="panel">
        <h2>{t("Leave categories", "Kategori cuti")}</h2>
        <ul>
          {w.categories.map((k) => (
            <li key={k.id}>
              {k.name} · {k.annual_days}{" "}
              {t("calendar days per year", "hari kalender per tahun")}
            </li>
          ))}
        </ul>
        <Form op="category">
          <div className="inputs">
            <Field label={t("Category", "Kategori")}>
              <input name="name" required />
            </Field>
            <Field
              label={t("Annual allowance in days", "Kuota hari per tahun")}
            >
              <input type="number" min="0" max="366" name="days" required />
            </Field>
          </div>
          <Button>{t("Add category", "Tambah kategori")}</Button>
        </Form>
      </section>
      <PolicyExtras w={w} t={t} />
    </>
  );
}
