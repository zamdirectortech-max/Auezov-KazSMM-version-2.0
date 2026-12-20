"use client";
import { useState } from "react";
import { api, localTime, type Context, type Entry } from "@/lib/studio";
import { API_URL } from "@/lib/backend-api";
import { StudioMedia } from "./studio-media";
import { StudioAI } from "./studio-ai";
export function Entries({ ctx, kind }: { ctx: Context; kind: string }) {
  const { t, dep, lead, busy, me, run } = ctx;
  const rows = ctx.records.filter(
    (r) => r.kind === kind && r.department === dep,
  );
  const one = ["workflow", "settings", "brand"].includes(kind);
  const [id, setId] = useState("");
  const current = one ? rows[0] : rows.find((r) => r.id === id);
  const d = current?.data;
  const [media, setMedia] = useState<string[]>(d?.media||[]);
  const [plan, setPlan] = useState("");
  const allowed = one ? me.role === "SUPER_ADMIN" : lead;
  const canEdit =
    allowed ||
    (kind === "task" && d?.assignee === me.id && me.role !== "ANALYST");
  const posts = ctx.posts.filter((p) => p.department === dep);
  const task = kind === "task";
  const [steps, setSteps] = useState<string[]>(
    d?.steps.length ? d.steps : ["MANAGER", "HEAD", "ADMIN"],
  );
  return (
    <div className="stack">
      {canEdit && (
        <form
          key={id}
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = Object.fromEntries(new FormData(form));
            run(async () => {
              await api("studio/records", {
                title: d?.title || t(kind),
                ...data,
                id: current?.id || "",
                kind,
                department: dep,
                media,
                steps: kind === "workflow" ? steps : [],
              });
              setId("");
              if(!one) setMedia([]);
              if(!one) form.reset();
            });
          }}
        >
          {kind === "workflow" ? (
            <>
              <div className="row">
                {steps.map((s, i) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setSteps(steps.filter((x) => x !== s))}
                  >
                    {i + 1}. {t(s)} ×
                  </button>
                ))}
              </div>
              <div className="row">
                {["MANAGER", "HEAD", "ADMIN"]
                  .filter((s) => !steps.includes(s))
                  .map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => setSteps([...steps, s])}
                    >
                      + {t(s)}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <>
              <label>
                {t("title")}
                <input
                  name="title"
                  required
                  defaultValue={d?.title || ""}
                  readOnly={!allowed}
                />
              </label>
              <label>
                {t(kind === "brand" ? "brandRules" : "body")}
                <textarea
                  rows={kind === "brand" ? 9 : 4}
                  name="body"
                  defaultValue={d?.body}
                  readOnly={!allowed}
                />
              </label>
              {task && (
                <div className="grid2">
                  <label>
                    {t("assignee")}
                    <select
                      name="assignee"
                      defaultValue={d?.assignee}
                      disabled={!allowed}
                    >
                      <option value="">—</option>
                      {ctx.users
                        .filter((u) => u.departments.includes(dep))
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.full_name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    {t("posts")}
                    <select
                      name="post"
                      defaultValue={d?.post}
                      disabled={!allowed}
                    >
                      <option value="">—</option>
                      {posts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.data.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("priority")}
                    <select
                      name="priority"
                      defaultValue={d?.priority}
                      disabled={!allowed}
                    >
                      {["normal", "low", "high"].map((s) => (
                        <option key={s} value={s}>
                          {t(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("status")}
                    <select name="status" defaultValue={d?.status}>
                      {["new", "active", "review", "done", "cancelled"].map(
                        (s) => (
                          <option key={s} value={s}>
                            {t(s)}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    {t("deadline")}
                    <input
                      name="deadline"
                      type="datetime-local"
                      defaultValue={d?.deadline}
                      readOnly={!allowed}
                    />
                  </label>
                  <label>
                    {t("comment")}
                    <input name="comment" />
                  </label>
                </div>
              )}
              {allowed && (task || kind==="brand" || kind==="template") && (
                <details>
                  <summary>{t("library")}</summary>
                  <StudioMedia
                    department={dep}
                    selected={media}
                    onChange={setMedia}
                  />
                </details>
              )}
            </>
          )}
          <div className="row">
            <button className="primary" disabled={busy}>
              {t("save")}
            </button>
            {id && (
              <button
                type="button"
                onClick={() => {
                  setId("");
                  setMedia([]);
                }}
              >
                {t("cancel")}
              </button>
            )}
          </div>
        </form>
      )}
      {rows
        .filter(() => !one || !allowed)
        .map((r) => (
          <article className="card stack" key={r.id}>
            <h2>{r.data.title}</h2>
            <p className="pre">{r.data.body}</p>
            {task && (
              <p>
                {t(r.data.status)} · {t(r.data.priority)} ·{" "}
                {ctx.users.find((u) => u.id === r.data.assignee)?.full_name}{" "}
                {r.data.deadline}{" "}
                {r.data.deadline &&
                  r.data.deadline < localTime(new Date().toISOString()) &&
                  !["done", "cancelled"].includes(r.data.status) &&
                  t("overdue")}
              </p>
            )}
            {r.data.media?.map((id,i)=><a key={id} target="_blank" rel="noreferrer" href={API_URL+"/api/v1/media/assets/"+id+"/file"}>{t("library")} {i+1}</a>)}
            <p className="pre">{r.data.comment}</p>
            {(allowed ||
              (task && r.data.assignee === me.id && me.role !== "ANALYST")) && (
              <button
                onClick={() => {
                  setId(r.id);
                  setMedia(r.data.media);
                  window.scrollTo(0, 0);
                }}
              >
                {t("edit")}
              </button>
            )}
          </article>
        ))}
      {!canEdit && !rows.length && <p>{t("empty")}</p>}
      {task && ctx.editor && (
        <section className="card stack">
          <h2>AI · {t("calendar")}</h2>
          <StudioAI
            department={dep}
            text={
              rows
                .map((r) => r.data.title + " " + r.data.deadline)
                .concat(posts.map((p) => p.data.title + " " + p.data.event))
                .join("\n") || t("news")
            }
            media={[]}
            platforms={[]}
            onApply={setPlan}
          />
          {plan && (
            <textarea
              rows={9}
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
            />
          )}
        </section>
      )}
    </div>
  );
}
