"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { LanguageSwitcher, useLocale } from "./locale-provider";
import { translate } from "@/lib/words";
import { api } from "@/lib/studio";
export default function Access({ mode = "login" }: { mode?: string }) {
  const { locale } = useLocale();
  const t = translate(locale);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="studio access">
      <section className="identity">
        <div className="seal">
          <img src="/auezov-university.png" alt="Auezov University" />
        </div>
        <div>
          <span className="goldline" />
          <h1>
            Auezov
            <br />
            KazSMM
          </h1>
          <p>{t("intro")}</p>
        </div>
        <small>AUEZOV UNIVERSITY</small>
      </section>
      <section className="signin">
        <LanguageSwitcher compact />
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setNotice("");
            const data = Object.fromEntries(new FormData(e.currentTarget));
            if (mode === "reset" || mode === "verify")
              data.token =
                new URLSearchParams(location.search).get("token") || "";
            try {
              await api("auth/" + mode, data, "POST", false);
              if (mode === "login") location.assign("/dashboard");
              else if (mode === "forgot") setNotice(t("sent"));
              else location.assign("/login");
            } catch (error) {
              setNotice(
                error instanceof Error &&
                  error.message === "smtp_not_configured"
                  ? t("smtp")
                  : t(mode === "login" ? "invalid" : "error"),
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <div>
            <h2>{t(mode)}</h2>
            {mode === "login" && <p className="muted">{t("sign")}</p>}
          </div>
          {(mode === "login" || mode === "forgot") && (
            <label>
              <span className="row">
                <Mail size={16} /> Email
              </span>
              <input
                type="email"
                required
                name="email"
                autoComplete="email"
                placeholder="name@auezov.edu.kz"
              />
            </label>
          )}
          {(mode === "login" || mode === "reset") && (
            <label>
              <span className="row">
                <LockKeyhole size={16} />
                {t("password")}
              </span>
              <input
                type="password"
                name="password"
                required
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                minLength={mode === "reset" ? 10 : 1}
              />
            </label>
          )}
          {notice && <p role="alert">{notice}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "…" : t(mode)} <ArrowRight size={17} />
          </button>
          <Link href={mode === "login" ? "/forgot" : "/login"}>
            {t(mode === "login" ? "forgot" : "login")}
          </Link>
        </form>
      </section>
    </main>
  );
}
