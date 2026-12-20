"use client";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/backend-api";
import { accountLabels } from "@/lib/account-labels";
import { api, networks, type Context } from "@/lib/studio";
import { useLocale } from "./locale-provider";

type Channel = keyof typeof networks;
type Connection = {
  platform: Channel;
  department: string;
  account: string;
  status: "MOCK" | "CONNECTED" | "WAITING" | "ERROR" | "EXPIRED";
  mode: "live" | "disconnect" | "mock";
  updated_at: string | null;
  created_at: string | null;
  expires_at: string | null;
};

export function Connections({ ctx }: { ctx: Context }) {
  const { locale } = useLocale();
  const labels = accountLabels[locale];
  const [items, setItems] = useState<Connection[]>([]);
  const [error, setError] = useState(false);
  const dep = ctx.dep;
  useEffect(() => {
    let active = true;
    setError(false);
    setItems([]);
    if (dep)
      api<Connection[]>("connections?department=" + encodeURIComponent(dep))
        .then((data) => {
          if (active) setItems(data);
        })
        .catch(() => {
          if (active) setError(true);
        });
    return () => {
      active = false;
    };
  }, [dep]);

  return (
    <>
      <p className="muted">{labels.hint}</p>
      {error && <p role="alert">{labels.error}</p>}
      <div className="grid2">
        {items
          .filter((item) => item.department === dep)
          .map((item) => (
            <Account ctx={ctx} key={dep + item.platform} initial={item} />
          ))}
      </div>
    </>
  );
}

function Account({ ctx, initial }: { ctx: Context; initial: Connection }) {
  const { locale } = useLocale();
  const labels = accountLabels[locale];
  const [item, setItem] = useState(initial);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const { platform, department } = item;
  const connected = item.mode !== "disconnect";
  const date = (value: string) => new Date(value).toLocaleString(locale);
  async function change(
    mode: Connection["mode"] | "check",
    form?: HTMLFormElement,
  ) {
    if (
      connected &&
      mode !== "check" &&
      !window.confirm(mode === "disconnect" ? labels.remove : labels.replace)
    )
      return;
    const data = form ? new FormData(form) : null;
    const expires = data?.get("expires");
    setBusy(true);
    setError(false);
    try {
      setItem(
        await api<Connection>("connections", {
          mode,
          department,
          platform,
          account: data?.get("account"),
          token: data?.get("token"),
          expires_at: expires ? new Date(String(expires)).toISOString() : null,
        }),
      );
      form?.reset();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card">
      <div className="row">
        <h3>{networks[platform]}</h3>
        <strong>{labels[item.status]}</strong>
      </div>
      {connected && <p>{item.account}</p>}
      {connected && item.created_at && (
        <p className="muted">
          {labels.created} · {date(item.created_at)}
        </p>
      )}
      {item.updated_at && (
        <p className="muted">
          {labels.updated} · {date(item.updated_at)}
        </p>
      )}
      {item.expires_at && (
        <p>
          {labels.date} · {date(item.expires_at)}
        </p>
      )}
      {platform === "tiktok" && <p>{labels.tiktok}</p>}
      {["youtube", "shorts"].includes(platform) && <p>{labels.youtube}</p>}
      {ctx.admin && (
        <fieldset disabled={busy}>
          <div className="row">
            {item.mode !== "mock" && (
              <button onClick={() => change("mock")}>{labels.mock}</button>
            )}
            {connected && (
              <>
                <button onClick={() => change("check")}>{labels.check}</button>
                <button onClick={() => change("disconnect")}>
                  {labels.disconnect}
                </button>
              </>
            )}
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer font-semibold">
              {labels.configure}
            </summary>
            <form
              className="grid gap-3 mt-3"
              onSubmit={(e) => {
                e.preventDefault();
                change("live", e.currentTarget);
              }}
            >
              <label>
                {platform === "telegram" ? labels.telegram : labels.account}
                <input
                  name="account"
                  required
                  maxLength={200}
                  defaultValue={item.mode === "live" ? item.account : ""}
                />
              </label>
              {platform !== "telegram" && (
                <button
                  type="button"
                  onClick={(e) => {
                    const input = e.currentTarget.form?.elements.namedItem(
                      "account",
                    ) as HTMLInputElement;
                    if (
                      !input.reportValidity() ||
                      (connected && !confirm(labels.replace))
                    )
                      return;
                    const query = new URLSearchParams({
                      department,
                      account: input.value,
                    });
                    location.assign(
                      API_URL +
                        "/api/v1/connections/oauth/" +
                        platform +
                        "?" +
                        query,
                    );
                  }}
                >
                  {labels.oauth}
                </button>
              )}
              <label>
                {labels.token}
                <input
                  name="token"
                  type="password"
                  autoComplete="off"
                  required
                />
              </label>
              <label>
                {labels.date}
                <input name="expires" type="datetime-local" />
              </label>
              <button className="primary">{labels.live}</button>
            </form>
          </details>
          {error && <p role="alert">{labels.failed}</p>}
        </fieldset>
      )}
    </section>
  );
}
