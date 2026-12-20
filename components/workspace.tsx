"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  House,
  Files,
  Plus,
  CalendarDays,
  ListChecks,
  Images,
  Megaphone,
  ChartColumn,
  FileChartColumn,
  LayoutTemplate,
  BookOpen,
  Globe,
  Bell,
  Shield,
  Settings,
  Search,
  Moon,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ArrowUpRight,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import {
  api,
  localTime,
  networks,
  statuses,
  type Context,
  type Person,
  type Space,
  type Post,
} from "@/lib/studio";
import { translate } from "@/lib/words";
import { useLocale, LanguageSwitcher } from "./locale-provider";
import { Editor, Review } from "./editor";
import { StudioAISettings } from "./studio-ai";
import { StudioMedia } from "./studio-media";
import { Staff } from "./staff";
import { Connections } from "./connections";
import { Operations } from "./operations";
import { Entries } from "./entries";
import { Calendar } from "./calendar";
import { Reports } from "./reports";
const nav: [string, LucideIcon][] = [
  ["home", House],
  ["posts", Files],
  ["calendar", CalendarDays],
  ["task", ListChecks],
  ["library", Images],
  ["campaign", Megaphone],
  ["analytics", ChartColumn],
  ["reports", FileChartColumn],
  ["template", LayoutTemplate],
  ["brand", BookOpen],
  ["accounts", Globe],
  ["notifications", Bell],
  ["admin", Shield],
  ["settings", Settings],
];
function link(id: string) {
  return id === "admin"
    ? "/admin"
    : id === "home"
      ? "/dashboard"
      : "/dashboard/" + id;
}
function PostList({ ctx, posts }: { ctx: Context; posts: Post[] }) {
  return posts.length ? (
    <div>
      {posts.map((p) => (
        <Link className="story" href={"/dashboard/posts/" + p.id} key={p.id}>
          <div>
            <strong>{p.data.title}</strong>
            <small>
              {Object.keys(p.data.variants).join(" · ")} &nbsp;{" "}
              {localTime(p.due || p.updated).replace("T", " ")}
            </small>
          </div>
          <span className={"badge " + p.status}>{ctx.t(p.status)}</span>
          <ChevronRight size={15} />
        </Link>
      ))}
    </div>
  ) : (
    <p className="blank">{ctx.t("empty")}</p>
  );
}
function Timeline({ ctx, full = false }: { ctx: Context; full?: boolean }) {
  const { t, me, posts } = ctx;
  const rows = full
    ? ctx.events
    : ctx.events.filter((e) => e.recipient === me.id);
  return (
    <section className="card stack">
      {!full && (
        <button onClick={() => ctx.run(() => api("studio/read", {}))}>
          {t("read")}
        </button>
      )}
      {rows.map((e) => {
        const p = posts.find((x) => x.id === e.object_id);
        return (
          <div className="story" key={e.id}>
            <div>
              <b>
                {!e.read && !full ? "● " : ""}
                {t(e.action)}
              </b>{" "}
              {p ? (
                <Link href={"/dashboard/posts/" + p.id}>{p.data.title}</Link>
              ) : (
                ctx.records.find((x) => x.id === e.object_id)?.data.title ||
                e.object_id
              )}
              <small>
                {localTime(e.created).replace("T", " ")} ·{" "}
                {ctx.users.find((u) => u.id === e.actor)?.full_name || e.actor}{" "}
                {full && e.ip}
              </small>
            </div>
          </div>
        );
      })}
      {!rows.length && <p>{t("empty")}</p>}
    </section>
  );
}

export default function Workspace() {
  const path = usePathname(),
    router = useRouter();
  const { locale } = useLocale(),
    t = translate(locale);
  const [, root, key, id, edit] = path.split("/");
  const section = root === "admin" ? key || "admin" : key || "home";
  const [space, set] = useState<Space>();
  const [department, choose] = useState("");
  const [dark, theme] = useState(false),
    [menu, open] = useState(false);
  const [busy, lock] = useState(false),
    [notice, say] = useState("");
  const [search, find] = useState("");
  const [filter, update] = useState<Record<string, string>>({});
  useEffect(() => {
    update({
      status: new URLSearchParams(location.search).get("status") || "",
    });
  }, [path]);
  const [files, setFiles] = useState<
    { id: string; name: string; department: string }[]
  >([]);
  const reload = useCallback(async () => {
    const { user } = await api<{ user: Person }>("auth/me");
    if (user.role === "USER") {
      location.assign("/login");
      return;
    }
    const [directory, workspace] = await Promise.all([
      api<Pick<Space, "users" | "departments">>("identity"),
      api<Omit<Space, "me" | "users" | "departments">>("studio"),
    ]);
    set({ ...directory, ...workspace, me: user });
  }, []);
  useEffect(() => {
    theme(localStorage.getItem("theme") === "dark");
    choose(localStorage.getItem("unit") || "");
    reload().catch(() => say("error"));
  }, [reload]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => say(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (
      !space?.posts.some((p) =>
        ["SCHEDULED", "PUBLISHING"].includes(p.status),
      ) ||
      edit ||
      section === "create"
    )
      return;
    const timer = setInterval(() => reload().catch(() => say("error")), 8000);
    return () => clearInterval(timer);
  }, [space, reload, edit, section]);
  async function run(fn: () => Promise<unknown>, dest?: string) {
    if (busy) return;
    lock(true);
    say("");
    try {
      await fn();
      await reload();
      if (dest) router.push(dest);
      say("saved");
    } catch (e) {
      const key = e instanceof Error ? e.message : "error";
      say(t(key) !== key ? key : "error");
    } finally {
      lock(false);
    }
  }
  if (!space)
    return (
      <main className="studio loading">
        {notice ? (
          <button onClick={() => location.reload()}>{t("retry")}</button>
        ) : (
          <div className="skeleton" />
        )}
      </main>
    );
  const { me, departments, users, records, events } = space;
  const admin = ["SUPER_ADMIN", "ADMIN"].includes(me.role),
    owner = me.role === "SUPER_ADMIN",
    lead = admin || me.role === "HEAD",
    editor = admin || ["AUTHOR", "MANAGER"].includes(me.role);
  const current = space.posts.find((p) => p.id === id);
  const chosen = departments.find((d) => d.id === department);
  const dep = current?.department || chosen?.id || departments[0]?.id || "";
  const query = search.toLowerCase().trim();
  const included = (value: unknown) =>
    JSON.stringify(value).toLowerCase().includes(query);
  const posts = space.posts.filter((p) => {
    const date = localTime(p.created).slice(0, 10);
    return (
      (!chosen || chosen.id === p.department) &&
      (!filter.from || date >= filter.from) &&
      (!filter.to || date <= filter.to) &&
      (!filter.status || p.status === filter.status) &&
      (!filter.accounts || filter.accounts in p.data.variants) &&
      (!filter.language || p.data.language === filter.language) &&
      (!filter.AUTHOR || p.author === filter.AUTHOR) &&
      (!filter.category || p.data.category === filter.category) &&
      (!filter.campaign || p.data.campaign === filter.campaign) &&
      (!query ||
        included(p.data) ||
        space.versions.some((v) => v.post === p.id && included(v.comment)))
    );
  });
  const ctx: Context = {
    ...space,
    posts,
    t,
    admin,
    lead,
    editor,
    run,
    dep,
    busy,
  };
  const unread = events.filter((e) => !e.read && e.recipient === me.id).length;
  const modules = owner
    ? [
        "system",
        "users",
        "roles",
        "departments",
        "accounts",
        "workflow",
        "brand",
        "category",
        "template",
        "ai",
        "queue",
        "audit",
        "settings",
      ]
    : ["accounts", "queue", "roles"];
  const pool = records.filter((r) => r.department === dep);
  const tabs = nav.filter(([name]) => name !== "admin" || admin);
  const options: Record<string, string[][]> = {
    status: statuses.map((k) => [k, t(k)]),
    accounts: Object.entries(networks),
    language: ["kk", "ru", "en"].map((l) => [l, l.toUpperCase()]),
    AUTHOR: users.map((u) => [u.id, u.full_name]),
    category: Array.from(new Set(space.posts.map((p) => p.data.category))).map(
      (k) => [k, t(k)],
    ),
    campaign: records
      .filter((r) => r.kind === "campaign")
      .map((r) => [r.id, r.data.title]),
  };
  const globalPage =
    ["home", "posts", "calendar", "analytics", "reports", "queue"].includes(
      section,
    ) && !id;
  const denied = <section className="card">403 · {t("forbidden")}</section>;
  function content() {
    if (root === "admin" && !admin) return denied;
    if (query) {
      const hits = [
        ...records
          .filter((r) => included(r.data))
          .map((r) => [r.data.title, link(r.kind)]),
        ...users
          .filter((u) => included([u.email, u.full_name]))
          .map((u) => [u.full_name, owner ? "/admin/users" : ""]),
        ...departments.filter((d) => included(d.name)).map((d) => [d.name, ""]),
        ...files
          .filter((f) => included(f.name))
          .map((f) => [f.name, link("library")]),
      ];
      return (
        <div className="card stack">
          <PostList ctx={ctx} posts={posts} />
          {hits.map(([s, url], i) => (
            <div key={i}>
              {url ? (
                <Link href={url}>
                  <mark>{s}</mark>
                </Link>
              ) : (
                <mark>{s}</mark>
              )}
            </div>
          ))}
        </div>
      );
    }
    if (section === "home") {
      const upcoming = posts
        .filter((p) => p.status === "SCHEDULED")
        .sort((a, b) => (a.due || "").localeCompare(b.due || ""));
      return (
        <>
          <div className="stats">
            {[
              "posts",
              "DRAFT",
              "REVIEW",
              "PUBLISHED",
              "SCHEDULED",
              "FAILED",
              "REJECTED",
              "WAITING",
            ].map((k) => (
              <button
                key={k}
                onClick={() => {
                  update({ ...filter, status: k === "posts" ? "" : k });
                  router.push(
                    "/dashboard/posts?status=" + (k === "posts" ? "" : k),
                  );
                }}
              >
                <span>{t(k)}</span>
                <strong>
                  {k === "posts"
                    ? posts.length
                    : posts.filter((p) => p.status === k).length}
                </strong>
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
          <div className="grid2">
            <section className="card">
              <h2>{t("recent")}</h2>
              <PostList ctx={ctx} posts={posts.slice(0, 5)} />
            </section>
            <section className="card">
              <h2>{t("upcoming")}</h2>
              <PostList ctx={ctx} posts={upcoming.slice(0, 5)} />
            </section>
          </div>
          <Reports
            ctx={ctx}
            report={false}
            platform={filter.accounts || ""}
            from={filter.from || ""}
            to={filter.to || ""}
          />
          <section className="card">
            <h2>{t("audit")}</h2>
            {events.slice(0, 5).map((e) => (
              <p className="story" key={e.id}>
                {t(e.action)} · {localTime(e.created).replace("T", " ")}
              </p>
            ))}
          </section>
        </>
      );
    }
    if (section === "posts" && id) {
      if (!current) return denied;
      return edit && editor ? (
        <Editor ctx={ctx} post={current} />
      ) : (
        <Review ctx={ctx} post={current} />
      );
    }
    if (section === "create") return editor ? <Editor ctx={ctx} /> : denied;
    if (section === "posts" || section === "queue")
      return (
        <section className="card">
          <PostList
            ctx={ctx}
            posts={
              section === "posts"
                ? posts
                : posts.filter((p) => p.results.length)
            }
          />
        </section>
      );
    if (section === "library")
      return (
        <div className="card">
          <StudioMedia department={dep} readOnly={!editor} />
        </div>
      );
    if (section === "calendar") return <Calendar ctx={ctx} />;
    if (["analytics", "reports"].includes(section))
      return (
        <Reports
          ctx={ctx}
          report={section === "reports"}
          platform={filter.accounts || ""}
          from={filter.from || ""}
          to={filter.to || ""}
        />
      );
    if (
      [
        "task",
        "campaign",
        "brand",
        "template",
        "category",
        "workflow",
      ].includes(section)
    )
      return <Entries kind={section} ctx={ctx} />;
    if (section === "accounts") return <Connections ctx={ctx} />;
    if (section === "notifications") return <Timeline ctx={ctx} />;
    if (section === "admin")
      return (
        <div className="grid2">
          {modules.map((k) => (
            <Link
              className="card row between"
              href={
                ["accounts", "brand", "template", "settings"].includes(k)
                  ? link(k)
                  : "/admin/" + k
              }
              key={k}
            >
              {t(k)}
              <ChevronRight size={17} />
            </Link>
          ))}
        </div>
      );
    if (section === "system") return owner ? <Operations ctx={ctx}/> : denied;
    if (section === "ai")
      return owner ? (
        <div className="card">
          <StudioAISettings />
        </div>
      ) : (
        denied
      );
    if (section === "settings" || section === "profile")
      return <Staff ctx={ctx} section="profile" />;
    if (
      section === "roles" ||
      (owner && ["users", "departments", "audit"].includes(section))
    )
      return (
        <>
          <Staff ctx={ctx} section={section} />
          {section === "audit" && <Timeline ctx={ctx} full />}
        </>
      );
    return denied;
  }
  return (
    <div className={"studio shell" + (dark ? " night" : "")}>
      <aside className={menu ? "shown" : ""}>
        <div className="row between">
          <Link href="/dashboard" className="wordmark">
            <img src="/auezov-university.png" alt="" />
            Auezov KazSMM
          </Link>
          <button
            className="mobile"
            onClick={() => open(false)}
            aria-label={t("menu")}
          >
            <X />
          </button>
        </div>
        {editor && (
          <Link className="create" href="/dashboard/create">
            <Plus size={18} />
            {t("create")}
          </Link>
        )}
        {tabs.map(([k, Icon]) => (
          <Link
            key={k}
            href={link(k)}
            className={
              "navitem " +
              (section === k || (root === "admin" && k === "admin")
                ? "active"
                : "")
            }
          >
            <Icon size={17} />
            {t(k)}
          </Link>
        ))}
      </aside>
      <main>
        <header className="toolbar">
          <button
            className="mobile"
            onClick={() => open(true)}
            aria-label={t("menu")}
          >
            <Menu />
          </button>
          <label className="row search">
            <Search size={17} />
            <input
              type="search"
              placeholder={t("search")}
              value={search}
              onFocus={() =>
                api<typeof files>("media/assets")
                  .then(setFiles)
                  .catch(() => say("error"))
              }
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <LanguageSwitcher compact />
          <button
            aria-label={t("theme")}
            onClick={() => {
              theme(!dark);
              localStorage.setItem("theme", dark ? "light" : "dark");
            }}
          >
            <Moon size={17} />
          </button>
          <Link
            className="row"
            href={link("notifications")}
            aria-label={t("notifications")}
          >
            <Bell size={18} />
            {unread || ""}
          </Link>
          <Link className="profile" href={link("settings")}>
            {me.full_name} <small>{t(me.role)}</small>
          </Link>
          <button
            aria-label={t("logout")}
            onClick={() =>
              run(async () => {
                await api("auth/logout", {});
                location.assign("/login");
              })
            }
          >
            <LogOut size={17} />
          </button>
        </header>
        <div className="page stack">
          <div className="row between">
            <div>
              <small className="crumb">
                <Link href="/dashboard">Auezov University</Link> /{" "}
                {t(root === "admin" ? "admin" : "home")}
              </small>
              <h1>{t(query ? "search" : edit ? "edit" : section)}</h1>
            </div>
            <div className="row">
              <select
                aria-label={t("departments")}
                disabled={Boolean(id)}
                value={globalPage ? chosen?.id || "" : dep}
                onChange={(e) => {
                  choose(e.target.value);
                  localStorage.setItem("unit", e.target.value);
                }}
              >
                {globalPage && (
                  <option value="">
                    {t("departments")} · {t("all")}
                  </option>
                )}
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button
                aria-label={t("check")}
                onClick={() => reload().catch(() => say("error"))}
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </div>
          {globalPage && (
            <details className="filters">
              <summary>
                {t("filters")}{" "}
                {Object.values(filter).filter(Boolean).length || ""}
              </summary>
              <div className="grid2">
                {["from", "to"].map((k) => (
                  <label key={k}>
                    {t(k)}
                    <input
                      type="date"
                      value={filter[k] || ""}
                      onChange={(e) =>
                        update({ ...filter, [k]: e.target.value })
                      }
                    />
                  </label>
                ))}
                {Object.entries(options).map(([k, list]) => (
                  <label key={k}>
                    {t(k)}
                    <select
                      value={filter[k] || ""}
                      onChange={(e) =>
                        update({ ...filter, [k]: e.target.value })
                      }
                    >
                      <option value="">{t("all")}</option>
                      {list.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <button onClick={() => update({})}>{t("resetFilters")}</button>
              </div>
            </details>
          )}
          <div key={dep + path} className="stack">
            {content()}
          </div>
        </div>
        {notice && (
          <div className="toast" role="status">
            {t(notice)}
          </div>
        )}
      </main>
    </div>
  );
}
