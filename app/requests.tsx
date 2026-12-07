import { Review } from "./review";
import type { Workspace } from "../lib/workspace";
import { Field, Form, Button, type T } from "./ui";
export function Requests({ w, t }: { w: Workspace; t: T }) {
  const note = (
    <Field
      label={t(
        "Reason (avoid sensitive details)",
        "Alasan (hindari rincian sensitif)",
      )}
    >
      <input name="note" minLength={3} maxLength={400} required />
    </Field>
  );
  return (
    <>
      {w.a.role !== "auditor" && (
        <div className="two">
          <section className="panel">
            <h2>{t("Request leave", "Ajukan cuti")}</h2>
            <Form op="request">
              <input type="hidden" name="kind" value="leave" />
              <Field label={t("Category", "Kategori")}>
                <select name="category">
                  {w.categories.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name} · {k.remaining}{" "}
                      {t("days left this year", "hari tersisa tahun ini")}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="pair">
                <Field label={t("First day", "Hari pertama")}>
                  <input type="date" name="first" required />
                </Field>
                <Field label={t("Last day", "Hari terakhir")}>
                  <input type="date" name="last" required />
                </Field>
              </div>
              {note}
              <Button>{t("Submit leave", "Ajukan cuti")}</Button>
            </Form>
          </section>
          <section className="panel">
            <h2>{t("Correct attendance", "Koreksi kehadiran")}</h2>
            {w.recentOwn.length ? (
              <Form op="request">
                <input type="hidden" name="kind" value="correction" />
                <Field label={t("Recorded shift", "Sif tercatat")}>
                  <select name="entry">
                    {w.recentOwn.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.work_date} · {r.zone}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t("Correct clock in", "Waktu masuk yang benar")}>
                  <input type="datetime-local" name="start" required />
                </Field>
                <Field
                  label={t("Correct clock out", "Waktu pulang yang benar")}
                >
                  <input type="datetime-local" name="end" required />
                </Field>
                {note}
                <Button>{t("Submit correction", "Ajukan koreksi")}</Button>
              </Form>
            ) : (
              <p>
                {t(
                  "Record a shift before requesting a correction.",
                  "Catat kehadiran sebelum mengajukan koreksi.",
                )}
              </p>
            )}
          </section>
        </div>
      )}
      <section className="panel">
        <h2>{t("Request register", "Daftar pengajuan")}</h2>
        {!w.requests.length && (
          <p className="empty">
            {t("No requests yet.", "Belum ada pengajuan.")}
          </p>
        )}
        {w.requests.map((r) => (
          <details key={r.id}>
            <summary>
              <b>{r.name}</b> · {r.category_name ?? t("Correction", "Koreksi")}
              <span>
                {r.state === "pending"
                  ? t("Pending", "Tertunda")
                  : r.state === "approved"
                    ? t("Approved", "Disetujui")
                    : t("Declined", "Ditolak")}
              </span>
            </summary>
            <p>
              {r.kind === "leave"
                ? r.first_day + " → " + r.last_day
                : r.new_in.toLocaleString(w.o.locale, {
                    timeZone: r.entry_zone ?? w.o.zone,
                  }) +
                  " → " +
                  r.new_out.toLocaleString(w.o.locale, {
                    timeZone: r.entry_zone ?? w.o.zone,
                  })}
            </p>
            <p>{r.note}</p>
            {r.state === "pending" &&
              r.person !== w.a.id &&
              ["owner", "admin", "hr", "supervisor"].includes(w.a.role) && (
                <Form op="decide">
                  <input type="hidden" name="id" value={r.id} />
                  <div className="pair">
                    <button className="btn" name="state" value="approved">
                      {t("Approve", "Setujui")}
                    </button>
                    <button className="outline" name="state" value="declined">
                      {t("Decline", "Tolak")}
                    </button>
                  </div>
                </Form>
              )}
          </details>
        ))}
      </section>
      <Review w={w} t={t} />
      <section className="panel">
        <h2>{t("My personal data", "Data pribadi saya")}</h2>
        <a href="/my-data">{t("Download my data", "Unduh data saya")}</a>
        {w.a.role !== "owner" && (
          <Form op="erasure">
            <input type="hidden" name="action" value="request" />
            <Button>
              {t(
                "Request account and record deletion",
                "Ajukan penghapusan akun dan rekaman",
              )}
            </Button>
          </Form>
        )}
        {w.erasures.map((e) => (
          <details key={e.id}>
            <summary>
              {e.name} · {e.state}
            </summary>
            {e.state === "pending" && w.a.role === "owner" && (
              <Form op="erasure">
                <input type="hidden" name="id" value={e.id} />
                <p>
                  {t(
                    "Approval permanently removes live attendance, evidence and sign-in access.",
                    "Persetujuan menghapus kehadiran, bukti, dan akses masuk secara permanen.",
                  )}
                </p>
                <div className="pair">
                  <button className="outline" name="action" value="declined">
                    {t("Decline", "Tolak")}
                  </button>
                  <button className="btn" name="action" value="approved">
                    {t("Approve deletion", "Setujui penghapusan")}
                  </button>
                </div>
              </Form>
            )}
          </details>
        ))}
      </section>
    </>
  );
}
