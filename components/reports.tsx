"use client";
import { useState } from "react";
import { API_URL } from "@/lib/backend-api";
import { localTime, networks, type Context } from "@/lib/studio";
import { csv, indicators, summarize } from "@/lib/metrics";
import { labels, words } from "./studio-labels";
import { useLocale } from "./locale-provider";

type Props = {
  ctx: Context;
  report: boolean;
  platform?: string;
  from?: string;
  to?: string;
};
type Cell = string | number;

function download(blob: Blob, extension: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "Auezov-KazSMM." + extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function Reports({ ctx, report, platform, from, to }: Props) {
  const { locale } = useLocale();
  const label = labels(locale);
  const t = (key: string) => (words[key] ? label(key) : ctx.t(key));
  const [dimension, setDimension] = useState("accounts");
  const [campaign, setCampaign] = useState("");
  const [insight, setInsight] = useState({ key: "", value: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const posts = ctx.posts.filter(
    (p) => !campaign || p.data.campaign === campaign,
  );
  const dept = (id: string) =>
    ctx.departments.find((d) => d.id === id)?.name || t("all");
  const person = (id: string) =>
    ctx.users.find((u) => u.id === id)?.full_name || "—";
  const network = (name: string) =>
    networks[name as keyof typeof networks] || name;
  const rows = posts
    .flatMap((p) => {
      const results = p.results
        .filter((r) => !platform || platform === r.platform)
        .map((r) => ({
          platform: r.platform,
          metrics: r.metrics || {},
          status: r.status,
        }));
      if (p.data.demoMetrics && !platform)
        results.push({
          platform: "DEMO",
          metrics: p.data.demoMetrics,
          status: p.status,
        });
      if (!results.length)
        results.push({
          platform:
            platform || Object.keys(p.data.variants).map(network).join(", "),
          metrics: {},
          status: p.status,
        });
      return results.map((r) => ({
        title: p.data.title,
        accounts: network(r.platform),
        departments: dept(p.department),
        language: p.data.language,
        category: t(p.data.category),
        hour: localTime(p.due || p.updated).slice(11, 13) + ":00",
        AUTHOR: person(p.author),
        status: t(r.status),
        metrics: r.metrics,
        length: p.data.body.length,
        tags: p.data.tags,
      }));
    })
    .sort((a, b) => (b.metrics.reach ?? -1) - (a.metrics.reach ?? -1));
  const demo = posts.some(
    (p) =>
      p.id.startsWith("demo-") || p.data.demoMetrics || p.status === "MOCK",
  );
  const totals = summarize(rows.map((row) => row.metrics));
  const dimensions = [
    "accounts",
    "departments",
    "category",
    "language",
    "hour",
    "AUTHOR",
  ] as const;
  const group = dimensions.find((x) => x === dimension) || "accounts";
  const groups = Array.from(new Set(rows.map((row) => row[group]))).map(
    (name) => {
      const subset = rows.filter((r) => r[group] === name);
      const stats = summarize(subset.map((r) => r.metrics));
      return {
        name,
        count: subset.length,
        reach: stats.reach,
        views: stats.views,
      };
    },
  );
  const peak = Math.max(1, ...groups.map((g) => g.reach ?? g.views ?? g.count));
  const period = [from || t("all"), to || t("all")].join(" — ");
  const key = JSON.stringify([
    period,
    campaign,
    ctx.dep,
    platform,
    locale,
    rows,
  ]);
  const recommendation = insight.key === key ? insight.value : "";
  const fields = [
    "title",
    "accounts",
    "departments",
    "AUTHOR",
    "status",
    ...indicators,
  ];
  const metadata: Cell[][] = [
    ["Auezov KazSMM", demo ? t("demo") : t("reports")],
    [t("period"), period],
    [
      t("departments"),
      Array.from(new Set(rows.map((r) => r.departments))).join(", "),
    ],
    [t("AUTHOR"), ctx.me.full_name],
    [t("hour"), new Date().toLocaleString(locale)],
    [t("posts"), posts.length],
    ...Object.entries(totals).map(([key, value]) => [t(key), value]),
    [t("recommendation"), recommendation],
    fields.map(t),
  ];
  const table: Cell[][] = rows.map((r) => [
    r.title,
    r.accounts,
    r.departments,
    r.AUTHOR,
    r.status,
    ...indicators.map((k) => r.metrics[k] ?? "—"),
  ]);
  const output = [...metadata, ...table];
  async function request(ai: boolean) {
    setBusy(true);
    setError(false);
    try {
      const payload = ai
        ? {
            department: ctx.dep || posts[0]?.department,
            language: locale,
            action: "recommend",
            text: JSON.stringify({
              totals,
              rows: rows.slice(0, 15).map(({ AUTHOR, ...rest }) => rest),
            }).slice(0, 29500),
          }
        : { rows: output, header: metadata.length };
      const response = await fetch(
        API_URL + "/api/v1/assistant" + (ai ? "" : "/xlsx"),
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(60000),
        },
      );
      if (!response.ok) throw Error();
      if (ai) {
        const data = await response.json();
        setInsight({ key, value: data.mock ? label("mock") : data.text });
      } else download(await response.blob(), "xlsx");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="report-view grid min-w-0 gap-4">
      <style>{`@media print{
 body *:has(.report-view)>:not(:has(.report-view)):not(.report-view),.report-view .no-print{display:none!important}
 body *:has(.report-view){display:block!important;padding:0!important;margin:0!important;overflow:visible!important}
 .report-view{display:block!important;color:#111;background:white}
 .report-view .card{padding:8px!important;margin-bottom:8px}
 .report-view table{min-width:0!important;font-size:8px!important;width:100%;table-layout:fixed;overflow-wrap:anywhere}
 .report-view td,.report-view th{padding:2px!important}
 @page{size:landscape;margin:12mm}
 }`}</style>
      <div className="card flex flex-wrap items-center gap-4">
        <img src="/auezov-university.png" alt="Auezov University" width="50" />
        <div className="flex-1">
          <strong>Auezov KazSMM · {t(report ? "reports" : "analytics")}</strong>
          <p>
            {period} · {ctx.me.full_name} ·{" "}
            {new Date().toLocaleDateString(locale)}
          </p>
          {demo && <strong>{t("demo")}</strong>}
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <label>
            {t("campaign")}
            <select
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
            >
              <option value="">{t("all")}</option>
              {ctx.records
                .filter((r) => r.kind === "campaign")
                .map((r) => (
                  <option value={r.id} key={r.id}>
                    {r.data.title}
                  </option>
                ))}
            </select>
          </label>
          {report && (
            <>
              <button
                onClick={() =>
                  download(
                    new Blob([csv(output)], { type: "text/csv;charset=utf-8" }),
                    "csv",
                  )
                }
              >
                CSV
              </button>
              <button disabled={busy} onClick={() => request(false)}>
                Excel
              </button>
              <button onClick={() => window.print()}>{t("print")}</button>
            </>
          )}
        </div>
      </div>
      {error && <p role="alert">{t("error")}</p>}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {["posts", ...indicators, "average", "engagement"].map((k) => (
          <div key={k} className="card">
            <small>{t(k)}</small>
            <p className="text-xl font-semibold">
              {k === "posts"
                ? posts.length
                : totals[k] === undefined
                  ? "—"
                  : totals[k].toLocaleString(locale) +
                    (k === "engagement" ? "%" : "")}
            </p>
          </div>
        ))}
      </div>
      {rows.length === 0 ? (
        <p>{t("empty")}</p>
      ) : (
        <>
          <div className="card grid gap-3">
            <label className="no-print">
              {t("filters")}
              <select
                value={dimension}
                onChange={(e) => setDimension(e.target.value)}
              >
                {dimensions.map((k) => (
                  <option key={k} value={k}>
                    {t(k)}
                  </option>
                ))}
              </select>
            </label>
            <strong>{t(group)}</strong>
            {groups.map((g) => (
              <div key={g.name}>
                <p>
                  {g.name} ·{" "}
                  {g.reach !== undefined
                    ? t("reach")
                    : g.views !== undefined
                      ? t("views")
                      : t("posts")}{" "}
                  {g.reach ?? g.views ?? g.count}
                </p>
                <progress
                  className="w-full accent-blue-800"
                  value={g.reach ?? g.views ?? g.count}
                  max={peak}
                />
              </div>
            ))}
          </div>
          <div className="card min-w-0 overflow-auto">
            <h3>{t("ranked")}</h3>
            <table>
              <thead>
                <tr>
                  {fields.map((k) => (
                    <th key={k}>{t(k)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.map((row, i) => (
                  <tr key={i}>
                    {row.map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card">
            {totals.reach !== undefined && (
              <p>
                {t("summary")} · {t("ranked")} №1 — {rows[0].title} (
                {rows[0].metrics.reach})
              </p>
            )}
            <button
              className="no-print"
              disabled={
                busy ||
                (totals.views === undefined && totals.reach === undefined)
              }
              onClick={() => request(true)}
            >
              {busy ? "…" : t("recommendation")}
            </button>
            {recommendation && (
              <p className="whitespace-pre-wrap">
                {t("recommendation")} · {recommendation}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
