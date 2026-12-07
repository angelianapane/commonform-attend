import type { Workspace } from "../lib/workspace";
import { Form, type T } from "./ui";
export function Review({ w, t }: { w: Workspace; t: T }) {
  if (!w.evidence.length) return null;
  return (
    <section className="panel">
      <h2>{t("Punch verification", "Verifikasi kehadiran")}</h2>
      {w.evidence.map((v) => (
        <details key={v.id}>
          <summary>
            <b>{v.name}</b> · {v.work_date} ·{" "}
            {v.direction === "in"
              ? t("Clock in", "Masuk")
              : t("Clock out", "Pulang")}
            <span>
              {
                {
                  manual: t("Manual review", "Tinjauan manual"),
                  accepted: t("Accepted", "Diterima"),
                  flagged: t("Flagged", "Ditandai"),
                  verified: t("Verified", "Terverifikasi"),
                }[v.state as "manual"]
              }
            </span>
          </summary>
          {v.has_photo && (
            <a href={"/evidence/" + v.id}>
              {t("View private photo", "Lihat foto privat")}
            </a>
          )}
          {v.person !== w.a.id &&
            v.state === "manual" &&
            ["owner", "admin", "hr"].includes(w.a.role) && (
              <Form op="review">
                <input type="hidden" name="id" value={v.id} />
                <div className="pair">
                  <button className="btn" name="state" value="accepted">
                    {t("Accept", "Terima")}
                  </button>
                  <button className="outline" name="state" value="flagged">
                    {t("Flag for follow-up", "Tandai untuk ditindaklanjuti")}
                  </button>
                </div>
              </Form>
            )}
        </details>
      ))}
    </section>
  );
}
