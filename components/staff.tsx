"use client";
import { useEffect, useState } from "react";
import { useLocale } from "./locale-provider";
import { api, roles, type Context } from "@/lib/studio";
import { staffWords } from "@/lib/staff-words";

const kinds = [
  "faculty",
  "school",
  "chair",
  "department",
  "office",
  "center",
  "institute",
  "administration",
];
type Audit = {
  id: string;
  user_id: string;
  created_at: string;
  action: string;
  metadata: { object: string; ip: string; user_agent: string };
};

export function Staff({ ctx, section }: { ctx: Context; section: string }) {
  const { locale } = useLocale();
  const t = staffWords(locale, ctx.t);
  const owner = ctx.me.role === "SUPER_ADMIN";
  const [editing, setEditing] = useState("");
  const [log, setLog] = useState<Audit[]>();
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState(false);
  const person = ctx.users.find((u) => u.id === editing);
  useEffect(() => {
    if (section !== "audit" || !owner) return;
    let active = true;
    api<Audit[]>("identity/audit")
      .then((items) => {
        if (active) setLog(items);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [section, owner]);

  if (section === "profile")
    return (
      <div className="grid2">
        <div className="card">
          <h2>{ctx.me.full_name}</h2>
          <p>{ctx.me.email}</p>
          <p>{t(ctx.me.role)}</p>
          {"email_verified" in ctx.me && ctx.me.email_verified ? (
            <p>{t("verified")}</p>
          ) : (
            <button
              disabled={ctx.busy || sent}
              onClick={() =>
                ctx.run(async () => {
                  await api("auth/send-verification", {});
                  setSent(true);
                })
              }
            >
              {sent ? t("sent") : t("verify")}
            </button>
          )}
        </div>
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = Object.fromEntries(new FormData(form));
            void ctx.run(async () => {
              await api("auth/change-password", data);
              form.reset();
            });
          }}
        >
          <label>
            {t("current")}
            <input
              required
              name="current_password"
              type="password"
              autoComplete="current-password"
            />
          </label>
          <label>
            {t("reset")}
            <input
              required
              minLength={10}
              maxLength={128}
              name="password"
              type="password"
              autoComplete="new-password"
            />
          </label>
          <button className="primary" disabled={ctx.busy}>
            {t("save")}
          </button>
        </form>
      </div>
    );

  if (section === "roles")
    return (
      <div className="grid2">
        {roles.map((role) => (
          <article key={role} className="card">
            <h2>{t(role)}</h2>
            <p>{t("role" + role)}</p>
          </article>
        ))}
      </div>
    );

  if (section === "audit") {
    if (!owner) return <p>{t("forbidden")}</p>;
    if (failed) return <p role="alert">{t("error")}</p>;
    if (!log) return <progress />;
    return (
      <div className="card">
        {!log.length && t("emptyLog")}
        {log.map((item) => (
          <article key={item.id} className="border-b py-3 break-words">
            <strong>{t(item.action)}</strong> ·{" "}
            {ctx.users.find((u) => u.id === item.user_id)?.full_name}
            <p>
              {ctx.users.find((u) => u.id === item.metadata.object)
                ?.full_name || item.metadata.object}
            </p>
            <small className="muted">
              {new Date(item.created_at).toLocaleString(locale)} ·{" "}
              {item.metadata.ip} · {item.metadata.user_agent}
            </small>
          </article>
        ))}
      </div>
    );
  }

  if (section === "departments")
    return (
      <>
        {owner && (
          <form
            className="card row"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = Object.fromEntries(new FormData(form));
              void ctx.run(async () => {
                await api("identity/departments", data);
                form.reset();
              });
            }}
          >
            <label>
              {t("unitName")}
              <input name="name" maxLength={200} required />
            </label>
            <label>
              {t("kind")}
              <select name="kind">
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {t(k)}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary" disabled={ctx.busy}>
              {t("save")}
            </button>
          </form>
        )}
        <div className="grid2">
          {ctx.departments.map((d) => (
            <div key={d.id} className="card">
              <strong>{d.name}</strong>
              <p>{t(d.kind)}</p>
            </div>
          ))}
        </div>
      </>
    );

  return (
    <>
      {owner && (
        <form
          key={editing}
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fields = new FormData(form);
            const data = {
              ...Object.fromEntries(fields),
              departments: fields.getAll("departments"),
            };
            if (person && !confirm(t("confirm"))) return;
            void ctx.run(async () => {
              if (person)
                await api("identity/users/" + person.id, data, "PATCH");
              else await api("identity/users", data);
              setEditing("");
              form.reset();
            });
          }}
        >
          <h2>{person ? person.full_name : t("createUser")}</h2>
          <div className="grid2">
            {!person && (
              <>
                <label>
                  {t("name")}
                  <input
                    name="full_name"
                    required
                    minLength={2}
                    maxLength={160}
                  />
                </label>
                <label>
                  {t("email")}
                  <input name="email" type="email" required />
                </label>
                <label>
                  {t("password")}
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={10}
                    maxLength={128}
                    autoComplete="new-password"
                  />
                </label>
              </>
            )}
            <label>
              {t("role")}
              <select name="role" defaultValue={person?.role ?? "AUTHOR"}>
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {t(role)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("departments")}
              <select
                name="departments"
                multiple
                required
                defaultValue={person?.departments ?? [ctx.dep]}
              >
                {ctx.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="row">
            <button className="primary" disabled={ctx.busy}>
              {t("save")}
            </button>
            {person && (
              <button type="button" onClick={() => setEditing("")}>
                {t("cancel")}
              </button>
            )}
          </div>
        </form>
      )}
      {ctx.users.map((u) => (
        <div key={u.id} className="card row">
          <div className="flex-1 break-words">
            <strong>{u.full_name}</strong>
            <p>{u.email}</p>
            <small>
              {ctx.departments
                .filter((d) => u.departments.includes(d.id))
                .map((d) => d.name)
                .join(", ")}
            </small>
          </div>
          <span>
            {t(u.role)} · {t(u.is_active ? "activeUser" : "blocked")}
          </span>
          {owner && u.id !== ctx.me.id && (
            <>
              <button
                onClick={() => {
                  setEditing(u.id);
                  window.scrollTo(0, 0);
                }}
              >
                {t("edit")}
              </button>
              <button
                disabled={ctx.busy}
                onClick={() => {
                  if (confirm(t("confirm")))
                    void ctx.run(() =>
                      api(
                        "identity/users/" + u.id,
                        { is_active: !u.is_active },
                        "PATCH",
                      ),
                    );
                }}
              >
                {t(u.is_active ? "block" : "grant")}
              </button>
            </>
          )}
        </div>
      ))}
    </>
  );
}
