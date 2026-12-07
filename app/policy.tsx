import type { Workspace } from "../lib/workspace";
import { Form, Field, Button, type T } from "./ui";
export function PolicyExtras({ w, t }: { w: Workspace; t: T }) {
  const o = w.o;
  return (
    <>
      <div className="two">
        <section className="panel">
          <h2>{t("Shifts", "Sif")}</h2>
          <ul>
            {w.shifts.map((s) => (
              <li key={s.id}>
                {s.name} · {s.starts.slice(0, 5)}–{s.ends.slice(0, 5)}
              </li>
            ))}
          </ul>
          <Form op="schedule">
            <input type="hidden" name="kind" value="shift" />
            <Field label={t("Shift name", "Nama sif")}>
              <input name="name" required />
            </Field>
            <div className="pair">
              <Field label={t("Start", "Mulai")}>
                <input type="time" name="start" required />
              </Field>
              <Field label={t("End", "Selesai")}>
                <input type="time" name="end" required />
              </Field>
            </div>
            <Button>{t("Add shift", "Tambah sif")}</Button>
          </Form>
        </section>
        <section className="panel">
          <h2>{t("Holiday calendar", "Kalender libur")}</h2>
          <ul>
            {w.holidays.map((h) => (
              <li key={h.day}>
                {h.day} · {h.name}
              </li>
            ))}
          </ul>
          <Form op="schedule">
            <input type="hidden" name="kind" value="holiday" />
            <Field label={t("Holiday name", "Nama hari libur")}>
              <input name="name" required />
            </Field>
            <Field label={t("Date", "Tanggal")}>
              <input type="date" name="day" required />
            </Field>
            <Button>{t("Add holiday", "Tambah hari libur")}</Button>
          </Form>
        </section>
      </div>
      {["owner", "admin"].includes(w.a.role) && (
        <>
          <section className="panel">
            <h2>{t("Verification and retention", "Verifikasi dan retensi")}</h2>
            <Form op="verification">
              <label className="check">
                <input name="geo" type="checkbox" defaultChecked={o.geo} />
                {t(
                  "Offer office geofence verification",
                  "Tawarkan verifikasi batas lokasi kantor",
                )}
              </label>
              <label className="check">
                <input name="photo" type="checkbox" defaultChecked={o.photo} />
                {t(
                  "Offer fresh camera verification",
                  "Tawarkan verifikasi foto kamera langsung",
                )}
              </label>
              <Field
                label={t(
                  "Purpose shown to employees",
                  "Tujuan yang ditampilkan kepada pegawai",
                )}
              >
                <input
                  name="reason"
                  maxLength={400}
                  defaultValue={o.justification}
                />
              </Field>
              <div className="inputs">
                {[
                  [
                    "accuracy",
                    t(
                      "Maximum uncertainty (metres)",
                      "Ketidakpastian maksimum (meter)",
                    ),
                    o.accuracy,
                    5,
                    2000,
                  ],
                  [
                    "evidence_days",
                    t("Photo retention (days)", "Retensi foto (hari)"),
                    o.evidence_days,
                    1,
                    90,
                  ],
                  [
                    "attendance_days",
                    t(
                      "Attendance retention (days)",
                      "Retensi kehadiran (hari)",
                    ),
                    o.attendance_days,
                    30,
                    3650,
                  ],
                ].map(([name, label, v, min, max]) => (
                  <Field key={name} label={String(label)}>
                    <input
                      type="number"
                      name={String(name)}
                      min={min}
                      max={max}
                      defaultValue={v}
                      required
                    />
                  </Field>
                ))}
              </div>
              <Button>
                {t("Save privacy policy", "Simpan kebijakan privasi")}
              </Button>
            </Form>
          </section>
          {w.offices.length > 0 && (
            <section className="panel">
              <h2>{t("Office boundary", "Batas lokasi kantor")}</h2>
              <Form op="boundary">
                <div className="inputs">
                  <Field label={t("Office", "Kantor")}>
                    <select name="id">
                      {w.offices.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {[
                    ["lat", t("Latitude", "Lintang"), -90, 90],
                    ["lon", t("Longitude", "Bujur"), -180, 180],
                    [
                      "radius",
                      t("Radius (metres)", "Radius (meter)"),
                      10,
                      5000,
                    ],
                  ].map(([n, l, min, max]) => (
                    <Field key={n} label={String(l)}>
                      <input
                        type="number"
                        name={String(n)}
                        min={min}
                        max={max}
                        step={n === "radius" ? "1" : "any"}
                        required
                      />
                    </Field>
                  ))}
                </div>
                <Button>{t("Save boundary", "Simpan batas lokasi")}</Button>
              </Form>
            </section>
          )}
        </>
      )}
    </>
  );
}
