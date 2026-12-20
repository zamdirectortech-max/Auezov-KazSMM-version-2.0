"use client";
import Link from "next/link";
import { useState } from "react";
import {
  api,
  change,
  categories,
  empty,
  networks,
  localTime,
  utc,
  type Context,
  type Post,
  type Content,
} from "@/lib/studio";
import { StudioAI } from "./studio-ai";
import { StudioMedia } from "./studio-media";
import { useLocale } from "./locale-provider";
import { API_URL } from "@/lib/backend-api";

const languages = ["kk", "ru", "en"];
const channels = Object.entries(networks);
export function Editor({ ctx, post }: { ctx: Context; post?: Post }) {
  const { t, dep, run, busy, records, users } = ctx;
  const { locale } = useLocale();
  const [data, set] = useState<Content>(
    post?.data || { ...empty, language: locale },
  );
  const [tab, select] = useState("body");
  const update = (v: Partial<Content>) => set((prev) => ({ ...prev, ...v }));
  const pool = records.filter((r) => r.department === dep);
  const people = users
    .filter((u) => u.departments.includes(dep) && u.is_active)
    .map((u) => [u.id, u.full_name]);
  const field = (key: keyof Content, options?: string[][], type = "text") => {
    const props = {
      value: String(data[key] || ""),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        update({ [key]: e.target.value }),
    };
    return (
      <label key={key}>
        {t(key)}
        {options ? (
          <select {...props}>
            {options.map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        ) : (
          <input type={type} {...props} />
        )}
      </label>
    );
  };
  function apply(text: string, target: string) {
    if (target === "body") update({ body: text });
    else if (languages.includes(target))
      update({ translations: { ...data.translations, [target]: text } });
    else update({ variants: { ...data.variants, [target]: text } });
    select(target);
  }
  const variants = Object.keys(data.variants);
  const value =
    tab === "body"
      ? data.body
      : languages.includes(tab)
        ? data.translations[tab] || ""
        : data.variants[tab] || "";
  function toggle(key: string) {
    const next = { ...data.variants };
    if (key in next) {
      delete next[key];
      if (tab === key) select("body");
    } else next[key] = "";
    update({ variants: next });
  }
  return (
    <div className="stack">
      <section className="card stack">
        <div className="row between">
          <h2>{t("details")}</h2>
          <span className="muted">{ctx.me.full_name}</span>
        </div>
        {field("title")}
        <div className="grid2">
          {field(
            "language",
            languages.map((l) => [l, l.toUpperCase()]),
          )}
          {field("category", [
            ...categories.map((k) => [k, t(k)]),
            ...pool
              .filter((r) => r.kind === "category")
              .map((r) => [r.data.title, r.data.title]),
          ])}
        </div>
        <details>
          <summary>
            {t("goal")} · {t("audience")} · {t("event")}
          </summary>
          <div className="grid2">
            {(
              [
                "topic",
                "goal",
                "audience",
                "tags",
                "mentions",
                "link",
                "location",
                "note",
              ] as const
            ).map((k) => field(k))}
            {field("event", undefined, "datetime-local")}
            {field(
              "zone",
              ["Asia/Almaty", "Asia/Bishkek", "Europe/London", "UTC"].map(
                (z) => [z, z],
              ),
            )}
            {field("assignee", [["", "—"], ...people])}
            {field("reviewer", [["", "—"], ...people])}
            {field("campaign", [
              ["", "—"],
              ...pool
                .filter((r) => r.kind === "campaign")
                .map((r) => [r.id, r.data.title]),
            ])}
          </div>
        </details>
        <h2>{t("variants")}</h2>
        <div className="row">
          {channels.map(([key, name]) => (
            <button
              key={key}
              aria-pressed={key in data.variants}
              onClick={() => toggle(key)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="row">
          {["body", ...languages, ...variants].map((k) => (
            <button key={k} aria-pressed={k === tab} onClick={() => select(k)}>
              {networks[k as keyof typeof networks] ||
                (k === "body" ? t("body") : k.toUpperCase())}
            </button>
          ))}
        </div>
        <label>
          {tab === "body" ? t("body") : tab.toUpperCase()}
          <textarea
            rows={8}
            maxLength={tab === "instagram" ? 2200 : 20000}
            placeholder={tab !== "body" ? data.body : ""}
            value={value}
            onChange={(e) => apply(e.target.value, tab)}
          />
        </label>
        <div className="row between">
          <select
            aria-label={t("template")}
            value=""
            onChange={(e) => {
              if (e.target.value) apply(e.target.value, tab);
            }}
          >
            <option value="">{t("template")}</option>
            {pool
              .filter((r) => r.kind === "template")
              .map((r) => (
                <option key={r.id} value={r.data.body}>
                  {r.data.title}
                </option>
              ))}
          </select>
          <small>
            {value.length} / {tab === "instagram" ? 2200 : 20000}
          </small>
        </div>
        <StudioAI
          department={dep}
          text={value || data.body || data.topic || data.title}
          platforms={variants}
          media={data.media}
          onApply={apply}
        />
      </section>
      <details className="card">
        <summary>
          {t("library")} · {data.media.length}
        </summary>
        <StudioMedia
          department={dep}
          selected={data.media}
          onChange={(media) => update({ media })}
        />
      </details>
      <div className="row card">
        <button
          className="primary"
          disabled={busy || !data.title.trim() || !dep}
          onClick={() =>
            run(async () => {
              const { demoMetrics, ...fields } = data;
              const saved = await api<Post>("studio/posts", {
                id: post?.id || "",
                department: dep,
                data: fields,
                revision: post?.revision || 0,
                action: "save",
              });
              location.assign("/dashboard/posts/" + saved.id);
            })
          }
        >
          {t("save")} · {t("DRAFT")}
        </button>
        <Link href="/dashboard/posts">{t("back")}</Link>
      </div>
    </div>
  );
}

export function Review({ ctx, post: p }: { ctx: Context; post: Post }) {
  const { t, run, me, admin, editor, busy } = ctx;
  const [comment, setComment] = useState("");
  const [due, setDue] = useState("");
  const [person, setPerson] = useState("");
  const [compare, setCompare] = useState("");
  const versions = ctx.versions.filter((v) => v.post === p.id);
  const selected = versions.find((v) => v.id === compare);
  const author = (id: string) =>
    ctx.users.find((u) => u.id === id)?.full_name || id;
  const manager = admin || me.role === "MANAGER";
  const canApprove =
    p.status === "REVIEW" &&
    (me.role === "SUPER_ADMIN" || me.role === p.steps[p.stage]);
  const editable =
    editor &&
    ["DRAFT", "CHANGES", "REJECTED", "APPROVED", "CANCELLED"].includes(
      p.status,
    );
  function act(key: string, extra: Record<string, unknown> = {}) {
    if (
      ["delete", "publish", "schedule", "cancel"].includes(key) &&
      !confirm(t("confirm"))
    )
      return;
    if (
      key === "schedule" &&
      ctx.posts.some(
        (o) => o.due && o.id !== p.id && localTime(o.due, p.data.zone) === due,
      ) &&
      !confirm(t("conflict"))
    )
      return;
    run(
      async () => {
        await change(p, key === "publish" ? "schedule" : key, {
          comment,
          ...extra,
        });
        setComment("");
      },
      key === "delete" ? "/dashboard/posts" : undefined,
    );
  }
  return (
    <div className="stack">
      <section className="card stack">
        <div className="row between">
          <span className="badge">
            {t(p.status)} · {t(p.steps[p.stage] || "")}
          </span>
          <span>{author(p.author)}</span>
        </div>
        <h2>{p.data.title}</h2>
        <p className="pre">{p.data.body}</p>
        {p.data.media.map((id, i) => (
          <a
            key={id}
            href={API_URL + "/api/v1/media/assets/" + id + "/file"}
            target="_blank"
            rel="noreferrer"
          >
            {t("library")} {i + 1}
          </a>
        ))}
        {Object.entries({ ...p.data.translations, ...p.data.variants }).map(
          ([k, v]) => (
            <details key={k}>
              <summary>{k.toUpperCase()}</summary>
              <p className="pre">{v || p.data.body}</p>
            </details>
          ),
        )}
        {p.data.note && (
          <p>
            {t("note")} · {p.data.note}
          </p>
        )}
        {p.due && (
          <p>
            {localTime(p.due, p.data.zone).replace("T", " ")} · {p.data.zone}
          </p>
        )}
        {p.results.map((r) => (
          <div className="row" key={r.platform}>
            {r.platform} · {t(r.status)} · {r.attempts} {r.error}
            {manager && ["FAILED", "WAITING"].includes(r.status) && (
              <button
                disabled={busy}
                onClick={() => act("retry", { platform: r.platform })}
              >
                {t("retry")}
              </button>
            )}
          </div>
        ))}
      </section>
      {me.role !== "ANALYST" && (
        <section className="card stack">
          <label>
            {t("comment")}
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </label>
          {p.status === "REVIEW" && ctx.lead && (
            <div className="row">
              <select
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                aria-label={t("assignee")}
              >
                <option value="">{t("assignee")}</option>
                {ctx.users
                  .filter((u) => u.departments.includes(p.department))
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name}
                    </option>
                  ))}
              </select>
              <input
                type="datetime-local"
                aria-label={t("deadline")}
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
              <button
                disabled={!person || busy}
                onClick={() =>
                  act("assign", {
                    assignee: person,
                    due: due ? utc(due, p.data.zone) : null,
                  })
                }
              >
                {t("assign")}
              </button>
            </div>
          )}
          {manager && p.status === "APPROVED" && (
            <div className="row">
              <label>
                {t("schedule")} · {p.data.zone}
                <input
                  type="datetime-local"
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                />
              </label>
              <button
                disabled={!due || busy}
                onClick={() => act("schedule", { due: utc(due, p.data.zone) })}
              >
                {t("schedule")}
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={() => act("publish")}
              >
                {t("publish")}
              </button>
            </div>
          )}
          <div className="row">
            {editable && (
              <Link href={"/dashboard/posts/" + p.id + "/edit"}>
                {t("edit")}
              </Link>
            )}
            {[
              ...(editable && p.status !== "APPROVED" ? ["submit"] : []),
              ...(canApprove ? ["approve", "return", "reject"] : []),
              ...(manager &&
              ["SCHEDULED", "WAITING", "FAILED"].includes(p.status)
                ? ["cancel"]
                : []),
              ...(comment.trim() ? ["comment"] : []),
              ...(admin &&
              !["PUBLISHING", "SCHEDULED", "PROCESSING"].includes(p.status)
                ? ["archive", "delete"]
                : []),
            ].map((k) => (
              <button
                key={k}
                disabled={busy}
                className={["submit", "approve"].includes(k) ? "primary" : ""}
                onClick={() => act(k)}
              >
                {t(k)}
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="card stack">
        <h2>{t("versions")}</h2>
        {versions.map((v) => (
          <div className="row between" key={v.id}>
            <span>
              {author(v.actor)} · {t(v.action)} ·{" "}
              {localTime(v.created).replace("T", " ")}
              <br />
              {v.comment}
            </span>
            <button onClick={() => setCompare(v.id)}>{t("compare")}</button>
          </div>
        ))}
        {selected && (
          <div className="grid2">
            <del className="pre">{selected.data.body}</del>
            <ins className="pre">{p.data.body}</ins>
          </div>
        )}
      </section>
    </div>
  );
}
