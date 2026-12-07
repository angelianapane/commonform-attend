import { ArrowDownRight, Clock3 } from "lucide-react";
import { Brand, Field, Form, Button, Lang, type T, Notice } from "./ui";
export function Auth({
  screen,
  t,
  lang,
  error,
}: {
  screen?: string;
  t: T;
  lang: string;
  error?: string;
}) {
  const register = screen === "register",
    activate = screen === "activate";
  return (
    <main className="auth">
      <div className="auth-story">
        <Brand />
        <div>
          <span className="dial" aria-hidden="true">
            <i />
            <b />
          </span>
          <h1>
            Time matters.
            <br />
            <em>People matter more.</em>
          </h1>
        </div>
        <span>
          Better systems for everyone. <ArrowDownRight size={17} />
        </span>
      </div>
      <div className="auth-form">
        <Lang lang={lang} />
        <div>
          <Clock3 size={24} />
          <h2>
            {register
              ? t("Create an organisation", "Buat organisasi")
              : activate
                ? t("Accept an invitation", "Terima undangan")
                : t("Welcome back", "Selamat datang")}
          </h2>
          <Notice t={t} error={error} />
          <Form op={register ? "register" : activate ? "activate" : "login"}>
            {register && (
              <>
                <Field label={t("Organisation name", "Nama organisasi")}>
                  <input name="organisation" required maxLength={90} />
                </Field>
                <Field label={t("Your name", "Nama Anda")}>
                  <input name="name" required maxLength={90} />
                </Field>
                <Field label={t("Time zone", "Zona waktu")}>
                  <input name="zone" defaultValue="UTC" required />
                </Field>
                <Field label={t("Default language", "Bahasa utama")}>
                  <select name="locale">
                    <option value="en">English</option>
                    <option value="id">Bahasa Indonesia</option>
                  </select>
                </Field>
                <Field
                  label={t(
                    "Registration key from your host",
                    "Kunci pendaftaran dari pengelola",
                  )}
                >
                  <input type="password" name="key" required />
                </Field>
              </>
            )}
            {activate ? (
              <Field label={t("Invitation code", "Kode undangan")}>
                <input name="code" autoComplete="off" required />
              </Field>
            ) : (
              <Field label="Email">
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                />
              </Field>
            )}
            <Field
              label={
                register || activate
                  ? t(
                      "Password (at least 12 characters)",
                      "Kata sandi (minimal 12 karakter)",
                    )
                  : t("Password", "Kata sandi")
              }
            >
              <input
                name="password"
                type="password"
                required
                minLength={register || activate ? 12 : 1}
                maxLength={128}
                autoComplete={
                  register || activate ? "new-password" : "current-password"
                }
              />
            </Field>
            <Button>
              {register
                ? t("Create workspace", "Buat ruang kerja")
                : activate
                  ? t("Activate account", "Aktifkan akun")
                  : t("Sign in", "Masuk")}
            </Button>
          </Form>
          <div className="auth-links">
            {!register && (
              <a href="/?screen=register">
                {t("Create an organisation", "Buat organisasi")}
              </a>
            )}
            {!activate && (
              <a href="/?screen=activate">
                {t("Use an invitation", "Gunakan undangan")}
              </a>
            )}
            {(register || activate) && (
              <a href="/">{t("Back to sign in", "Kembali untuk masuk")}</a>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
