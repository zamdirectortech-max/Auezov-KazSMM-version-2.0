"use client";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/backend-api";
import { useLocale } from "./locale-provider";
import { labels, tools, words } from "./studio-labels";

type Props = {
  department: string;
  text: string;
  platforms: string[];
  media: string[];
  brand?: string;
  onApply: (text: string, target: string) => void;
};
const endpoint = API_URL + "/api/v1/assistant";
const languages = ["kk", "ru", "en"];
async function call(path: string, init: RequestInit) {
  const response = await fetch(endpoint + path, {
    credentials: "include",
    ...init,
  });
  const data = await response.json();
  if (!response.ok) throw Error(words[data.detail] ? data.detail : "error");
  return data;
}
const headers = { "Content-Type": "application/json" };
export function StudioAI({
  department,
  text,
  platforms,
  media,
  onApply,
}: Props) {
  const { locale } = useLocale();
  const t = labels(locale);
  const [language, setLanguage] = useState<string>(locale);
  const [action, setAction] = useState("generate");
  const [platform, setPlatform] = useState("");
  const [busy, setBusy] = useState<AbortController | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    text: string;
    mock: boolean;
    target: string;
  } | null>(null);
  const network = platforms.includes(platform) ? platform : platforms[0];
  async function run() {
    const controller = new AbortController();
    setBusy(controller);
    setError("");
    setResult(null);
    const target =
      action === "translate" ? language : action === "adapt" ? network : "body";
    try {
      const data = await call("", {
        method: "POST",
        headers,
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(60000),
        ]),
        body: JSON.stringify({
          department,
          text,
          media,
          language,
          action,
          target,
        }),
      });
      setResult({ ...data, target });
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error && words[e.message] ? e.message : "error");
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label>
          {t("action")}
          <select value={action} onChange={(e) => setAction(e.target.value)}>
            {tools.map((x) => (
              <option key={x} value={x}>
                {t(x)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("language")}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {languages.map((x) => (
              <option key={x} value={x}>
                {x.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        {action === "adapt" && (
          <label>
            {t("platform")}
            <select
              value={network || ""}
              onChange={(e) => setPlatform(e.target.value)}
            >
              {platforms.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
        {busy ? (
          <button type="button" onClick={() => busy.abort()}>
            {t("cancel")} …
          </button>
        ) : (
          <button
            type="button"
            disabled={!department || (action === "adapt" && !network)}
            onClick={run}
          >
            AI · {t("run")}
          </button>
        )}
      </div>
      {error && <p role="alert">{t(error)}</p>}
      {result && (
        <div className="grid gap-2">
          <b>
            {result.mock ? t("mock") : t("result")} ·{" "}
            {result.target === "body" ? t("generate") : result.target}
          </b>
          <textarea
            aria-label={t("result")}
            rows={6}
            value={result.text}
            onChange={(e) => setResult({ ...result, text: e.target.value })}
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onApply(result.text, result.target);
                setResult(null);
              }}
            >
              {t("apply")}
            </button>
            <button type="button" onClick={() => setResult(null)}>
              {t("cancel")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function StudioAISettings() {
  const t = labels(useLocale().locale);
  const [config, setConfig] = useState({
    provider: "mock",
    model: "",
    url: "",
    key: "",
  });
  const [notice, setNotice] = useState("");
  useEffect(() => {
    call("/config", {})
      .then((data) => setConfig({ ...data, key: "" }))
      .catch(() => setNotice("error"));
  }, []);
  async function save() {
    try {
      await call("/config", {
        method: "PUT",
        headers,
        body: JSON.stringify(config),
      });
      setConfig({ ...config, key: "" });
      setNotice("saved");
    } catch (e) {
      setNotice(e instanceof Error && words[e.message] ? e.message : "error");
    }
  }
  return (
    <div className="grid gap-3">
      <label>
        AI
        <select
          value={config.provider}
          onChange={(e) =>
            setConfig({
              ...config,
              provider: e.target.value,
              key: "",
              url: "",
              model: "",
            })
          }
        >
          {["mock", "openai", "gemini", "anthropic", "local"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {config.provider !== "mock" && (
        <>
          <label>
            {t("model")}
            <input
              value={config.model}
              onChange={(e) => setConfig({ ...config, model: e.target.value })}
            />
          </label>
          {["local", "openai"].includes(config.provider) && (
            <label>
              API URL
              <input
                value={config.url}
                onChange={(e) => setConfig({ ...config, url: e.target.value })}
              />
            </label>
          )}
          <label>
            {t("apiKey")}
            <input
              type="password"
              autoComplete="new-password"
              value={config.key}
              onChange={(e) => setConfig({ ...config, key: e.target.value })}
            />
          </label>
        </>
      )}
      <button type="button" onClick={save}>
        {t("save")}
      </button>
      {notice && <p role="status">{t(notice)}</p>}
    </div>
  );
}
