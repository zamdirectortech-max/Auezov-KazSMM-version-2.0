"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, CalendarClock } from "lucide-react";
import {
  change,
  localTime,
  networks,
  utc,
  type Context,
  type Post,
} from "@/lib/studio";
import { useLocale } from "./locale-provider";
import styles from "./calendar.module.css";

type View = "month" | "week" | "day" | "list";
type Item = { post: Post; time: string; event: boolean };
const modes: View[] = ["day", "week", "month", "list"];
const zone = "Asia/Almaty";
const dateKey = (date: Date) => date.toISOString().slice(0, 10);
const shift = (key: string, days: number) =>
  dateKey(new Date(Date.parse(key) + days * 86400000));
const monday = (key: string) =>
  shift(key, -((new Date(key).getUTCDay() + 6) % 7));

function monthStart(key: string, offset = 0) {
  const date = new Date(key);
  date.setUTCMonth(date.getUTCMonth() + offset, 1);
  return dateKey(date);
}

function daysFor(view: View, key: string) {
  if (view === "day") return [key];
  const first = view === "week" ? monday(key) : monthStart(key);
  const start = view === "month" ? monday(first) : first;
  const days =
    view === "week"
      ? 7
      : (Date.parse(monthStart(key, 1)) - Date.parse(start)) / 86400000;
  const count = view === "month" ? Math.ceil(days / 7) * 7 : days;
  return Array.from({ length: count }, (_, i) => shift(start, i));
}

function getItems(post: Post): Item[] {
  const items: Item[] = [];
  if (post.due)
    items.push({ post, time: localTime(post.due, zone), event: false });
  if (post.data.event) {
    try {
      const time = localTime(
        utc(post.data.event.slice(0, 16), post.data.zone),
        zone,
      );
      items.push({ post, time, event: true });
    } catch {
      /* A malformed legacy event cannot invalidate its scheduled post. */
    }
  }
  return items;
}

export function Calendar({ ctx }: { ctx: Context }) {
  const { locale } = useLocale();
  const { t, posts, busy } = ctx;
  const today = localTime(new Date().toISOString(), zone).slice(0, 10);
  const [anchor, setAnchor] = useState(today);
  const [view, setView] = useState<View>("month");
  const [edit, setEdit] = useState<{ id: string; value: string } | null>(null);
  const days = daysFor(view, anchor);
  const entries = posts
    .flatMap(getItems)
    .sort((a, b) => a.time.localeCompare(b.time));
  const selected = posts.find((p) => p.id === edit?.id);
  const editable = (p: Post) =>
    !busy &&
    (ctx.admin || ctx.me.role === "MANAGER") &&
    p.status === "SCHEDULED" &&
    !p.results.some((r) => r.attempts > 0);
  const format = (key: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options }).format(
      new Date(key),
    );
  const heading =
    view === "week"
      ? days
          .map((d) =>
            format(d, { month: "short", day: "numeric", year: "numeric" }),
          )
          .filter((_, i) => i === 0 || i === 6)
          .join(" – ")
      : format(anchor, {
          month: "long",
          year: "numeric",
          day: view === "day" ? "numeric" : undefined,
        });
  function navigate(direction: number) {
    setAnchor(
      view === "day" || view === "week"
        ? shift(anchor, direction * (view === "day" ? 1 : 7))
        : monthStart(anchor, direction),
    );
  }

  async function move(post: Post, value: string) {
    if (!editable(post) || !value || !post.due) return;
    const due = utc(value, zone);
    if (localTime(post.due) === value) {
      setEdit(null);
      return;
    }
    const overlap = posts.some(
      (p) =>
        p.id !== post.id &&
        p.status === "SCHEDULED" &&
        p.due &&
        localTime(p.due) === value &&
        Object.keys(p.data.variants).some((key) => key in post.data.variants),
    );
    if (!confirm(t(overlap ? "conflict" : "confirm"))) return;
    await ctx.run(async () => {
      await change(post, "reschedule", { due });
      setEdit(null);
      setAnchor(value.slice(0, 10));
    });
  }

  function renderEntry({ post, time, event }: Item) {
    const channels = Object.entries(networks)
      .filter(([key]) => key in post.data.variants)
      .map(([, label]) => label)
      .join(", ");
    const canMove = !event && editable(post);
    return (
      <article
        className={styles.item}
        key={post.id + (event ? "event" : "post")}
        data-status={event ? "event" : post.status}
        draggable={canMove}
        onDragStart={(e) => {
          if (canMove) e.dataTransfer.setData("application/x-post-id", post.id);
        }}
      >
        <Link draggable={false} href={"/dashboard/posts/" + post.id}>
          <time dateTime={utc(time, zone)}>
            {time.slice(11)} · {t(event ? "event" : post.status)}
          </time>
          <strong>{post.data.title}</strong>
          {!event && <small>{channels}</small>}
        </Link>
        {canMove && (
          <button
            type="button"
            aria-label={t("edit") + " " + post.data.title}
            onClick={() => setEdit({ id: post.id, value: time })}
          >
            <CalendarClock size={15} />
            {t("edit")}
          </button>
        )}
      </article>
    );
  }
  const isGrid = view === "month" || view === "week";
  const groups = days.map((day) => ({
    day,
    items: entries.filter((entry) => entry.time.startsWith(day)),
  }));
  return (
    <section className="card stack">
      <div className="row between">
        <div className="row">
          <button
            type="button"
            aria-label={t("back")}
            onClick={() => navigate(-1)}
          >
            <ChevronLeft size={17} />
          </button>
          <strong aria-live="polite">{heading}</strong>
          <button
            type="button"
            aria-label={t("next")}
            onClick={() => navigate(1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <div className="row">
          {modes.map((mode) => (
            <button
              key={mode}
              aria-pressed={view === mode}
              type="button"
              className={view === mode ? "primary" : ""}
              onClick={() => setView(mode)}
            >
              {t(mode)}
            </button>
          ))}
        </div>
      </div>
      <div className="row">
        <button type="button" onClick={() => setAnchor(today)}>
          {format(today, { weekday: "short", day: "numeric", month: "short" })}
        </button>
        <input
          type="date"
          aria-label={t("calendar")}
          value={anchor}
          onChange={(e) => {
            if (e.target.value) setAnchor(e.target.value);
          }}
        />
        <small>{zone}</small>
      </div>
      {edit && selected && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            move(selected, edit.value);
          }}
        >
          <label>
            {selected.data.title} · {zone}
            <input
              required
              autoFocus
              type="datetime-local"
              value={edit.value}
              min={localTime(new Date().toISOString())}
              onChange={(e) => setEdit({ ...edit, value: e.target.value })}
            />
          </label>
          <button className="primary" disabled={busy}>
            {t("save")}
          </button>
          <button type="button" onClick={() => setEdit(null)}>
            {t("cancel")}
          </button>
        </form>
      )}
      <div className={isGrid ? styles.grid : styles.list}>
        {groups.map(({ day, items }) =>
          view === "list" && !items.length ? null : (
            <section
              key={day}
              className={styles.day}
              data-today={day === today}
              data-outside={
                view === "month" && day.slice(0, 7) !== anchor.slice(0, 7)
              }
              onDragOver={(e) => {
                if (day >= today) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                const post = posts.find(
                  (p) =>
                    p.id === e.dataTransfer.getData("application/x-post-id"),
                );
                if (post?.due && editable(post)) {
                  const value = day + "T" + localTime(post.due).slice(11);
                  if (value <= localTime(new Date().toISOString()))
                    setEdit({ id: post.id, value });
                  else move(post, value);
                }
              }}
            >
              <button
                type="button"
                className={styles.date}
                disabled={view === "day"}
                onClick={() => {
                  setAnchor(day);
                  setView("day");
                }}
              >
                {format(day, {
                  weekday: "short",
                  day: "numeric",
                  month: isGrid ? undefined : "short",
                })}
              </button>
              {items.map(renderEntry)}
            </section>
          ),
        )}
      </div>
      {!groups.some((g) => g.items.length > 0) && (
        <p className="muted">{t("empty")}</p>
      )}
    </section>
  );
}
