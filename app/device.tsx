"use client";
import { useRef, useState, useEffect } from "react";
function Device({
  geo,
  photo,
  id,
  reason,
  days,
}: {
  geo: boolean;
  photo: boolean;
  id: boolean;
  reason: string;
  days: number;
}) {
  const t = (en: string, ind: string) => (id ? ind : en);
  const [enabled, setEnabled] = useState(false),
    [image, setImage] = useState(""),
    [message, setMessage] = useState(""),
    [point, setPoint] = useState<GeolocationCoordinates | null>(null);
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    generation = useRef(0);
  function stop() {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }
  useEffect(
    () => () => {
      generation.current++;
      stop();
    },
    [],
  );
  function reset() {
    generation.current++;
    stop();
    setEnabled(false);
    setImage("");
    setPoint(null);
    setMessage("");
  }
  async function startCamera() {
    const seq = ++generation.current;
    stop();
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
        audio: false,
      });
      if (seq !== generation.current) {
        s.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play();
      }
    } catch {
      if (seq === generation.current) {
        stop();
        setMessage(
          t(
            "Camera unavailable. Manual review is available.",
            "Kamera tidak tersedia. Gunakan tinjauan manual.",
          ),
        );
      }
    }
  }
  function capture() {
    const v = video.current;
    if (!v?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = Math.round((480 * v.videoHeight) / v.videoWidth);
    canvas.getContext("2d")?.drawImage(v, 0, 0, canvas.width, canvas.height);
    setImage(canvas.toDataURL("image/jpeg", 0.7));
    stop();
    setMessage(t("Photo captured.", "Foto diambil."));
  }
  function locate() {
    const seq = generation.current;
    if (!navigator.geolocation) {
      setMessage(t("Location unavailable.", "Lokasi tidak tersedia."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (seq === generation.current) {
          setPoint(p.coords);
          setMessage(
            t(
              "Location ready for this punch.",
              "Lokasi siap untuk pencatatan ini.",
            ),
          );
        }
      },
      () =>
        setMessage(
          t(
            "Location unavailable. Use manual review.",
            "Lokasi tidak tersedia. Gunakan tinjauan manual.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }
  return (
    <fieldset>
      <legend>{t("Verification method", "Metode verifikasi")}</legend>
      <p>{reason}</p>
      <p>
        {t(
          "Manual review is available. Location is checked once and discarded. Photo retention (days)",
          "Tinjauan manual tersedia. Lokasi diperiksa sekali lalu dibuang. Retensi foto (hari)",
        )}{" "}
        · {days}
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => (e.target.checked ? setEnabled(true) : reset())}
        />
        {t("Use device verification", "Gunakan verifikasi perangkat")}
      </label>
      <input
        type="hidden"
        name="verify"
        value={enabled ? "device" : "manual"}
      />
      {enabled && (
        <>
          {geo && (
            <button className="outline" type="button" onClick={locate}>
              {t("Check my location once", "Periksa lokasi saya sekali")}
            </button>
          )}
          {photo && (
            <>
              <video
                ref={video}
                muted
                playsInline
                aria-label={t("Camera preview", "Pratinjau kamera")}
              />
              <button type="button" className="outline" onClick={startCamera}>
                {t("Open camera", "Buka kamera")}
              </button>
              <button type="button" className="outline" onClick={capture}>
                {t("Take photo", "Ambil foto")}
              </button>
              <input type="hidden" name="image" value={image} />
            </>
          )}
          {point && (
            <>
              <input type="hidden" name="lat" value={point.latitude} />
              <input type="hidden" name="lon" value={point.longitude} />
              <input type="hidden" name="accuracy" value={point.accuracy} />
            </>
          )}
        </>
      )}
      <small role="status">{message}</small>
    </fieldset>
  );
}

export function PunchFields({
  offices,
  geo,
  photo,
  id,
  reason,
  days,
}: {
  offices: { id: string; name: string }[];
  geo: boolean;
  photo: boolean;
  id: boolean;
  reason: string;
  days: number;
}) {
  const [mode, setMode] = useState("office");
  const [office, setOffice] = useState("");
  const t = (en: string, ind: string) => (id ? ind : en);
  const needsLocation = geo && mode === "office";
  return (
    <>
      <div className="shift-fields">
        <label className="field">
          <span>{t("Work arrangement", "Pola kerja")}</span>
          <select
            name="mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="office">{t("Office", "Kantor")}</option>
            <option value="remote">{t("Remote", "Jarak jauh")}</option>
            <option value="field">{t("Field", "Lapangan")}</option>
          </select>
        </label>
        {offices.length > 0 && mode === "office" && (
          <label className="field">
            <span>{t("Office (if applicable)", "Kantor (jika relevan)")}</span>
            <select
              name="office"
              value={office}
              onChange={(e) => setOffice(e.target.value)}
            >
              <option value="">—</option>
              {offices.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {(needsLocation || photo) && (
        <Device
          key={mode + ":" + office}
          geo={needsLocation}
          photo={photo}
          id={id}
          reason={reason}
          days={days}
        />
      )}
    </>
  );
}
