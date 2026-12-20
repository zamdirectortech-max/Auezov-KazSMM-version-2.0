"use client";
import { useState, useEffect } from "react";
import { API_URL } from "@/lib/backend-api";
import { useLocale } from "./locale-provider";
import { labels, words } from "./studio-labels";

const base = API_URL + "/api/v1/media/assets";
type Props = {
  department: string;
  readOnly?: boolean;
  selected?: string[];
  onChange?: (ids: string[]) => void;
};
type Details = {
  folder: string;
  tags: string;
  rights: string;
  source: string;
  taken: string | null;
};
type Item = {
  department: string;
  name: string;
  id: string;
  mime: string;
  size: number;
  details: Details;
  deleted: boolean;
  editable: boolean;
  author: string;
  created: string;
  info: {
    width?: number;
    height?: number;
    duration?: string;
    variants: string[];
  };
};
const defaults: Details = {
  folder: "",
  tags: "",
  rights: "",
  source: "",
  taken: null,
};
async function api(path = "", init: RequestInit = {}) {
  const response = await fetch(base + path, {
    credentials: "include",
    ...init,
  });
  const data = await response.json();
  if (!response.ok) throw Error(words[data.detail] ? data.detail : "error");
  return data;
}
export function StudioMedia({
  department,
  selected = [],
  onChange,
  readOnly = false,
}: Props) {
  const t = labels(useLocale().locale);
  const [items, setItems] = useState<Item[]>([]);
  const [trash, setTrash] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState("");
  const [order, setOrder] = useState("newest");
  const [format, setFormat] = useState("");
  const [edit, setEdit] = useState("");
  const [data, setData] = useState<Details>(defaults);
  async function reload() {
    setItems(await api());
  }
  useEffect(() => {
    reload().catch(() => setError("error"));
  }, [department]);
  async function work(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await operation();
    } catch (e) {
      setError(e instanceof Error && words[e.message] ? e.message : "error");
    } finally {
      await reload().catch(() => setError("error"));
      setBusy(false);
    }
  }
  function upload(files: File[]) {
    const ids = [...selected];
    return work(async () => {
      for (const file of files) {
        const body = new FormData();
        body.set("media", file);
        body.set("department", department);
        body.set("details", JSON.stringify(data));
        const item = await api("", { method: "POST", body });
        ids.push(item.id);
        onChange?.([...ids]);
      }
    });
  }
  const filtered = items.filter(
    (a) => !department || a.department === department,
  );
  const visible = filtered.filter(
    (a) =>
      a.deleted === trash &&
      (!folder || folder === a.details.folder) &&
      a.mime.startsWith(format) &&
      [a.name, a.author, ...Object.values(a.details)]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  if (order === "name") visible.sort((a, b) => a.name.localeCompare(b.name));
  const fields = (
    <div className="grid gap-2 md:grid-cols-3">
      {(Object.keys(defaults) as (keyof Details)[]).map((key) => (
        <label key={key}>
          {t(key)}
          <input
            value={data[key] || ""}
            type={key === "taken" ? "date" : "text"}
            onChange={(e) =>
              setData({
                ...data,
                [key]:
                  key === "taken" && !e.target.value ? null : e.target.value,
              })
            }
          />
        </label>
      ))}
    </div>
  );
  return (
    <section className="grid min-w-0 gap-4">
      {!readOnly && !trash && department && !edit && (
        <div className="grid gap-3">
          <label>
            {t("upload")}
            <input
              className="block w-full"
              type="file"
              multiple
              disabled={busy}
              accept=".jpg,.jpeg,.png,.webp,.mp4,.mov,.docx,.pdf,.txt"
              onChange={(e) => {
                upload(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
          </label>
          <details>
            <summary>{t("metadata")}</summary>
            {fields}
          </details>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          aria-label={t("search")}
          placeholder={t("search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label={t("folder")}
          value={folder}
          onChange={(e) => setFolder(e.target.value)}
        >
          <option value="">{t("folder")}</option>
          {Array.from(
            new Set(filtered.map((x) => x.details.folder).filter(Boolean)),
          ).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label={t("all")}
          value={format}
          onChange={(e) => setFormat(e.target.value)}
        >
          <option value="">{t("all")}</option>
          {Array.from(new Set(filtered.map((x) => x.mime))).map((x) => (
            <option key={x} value={x}>
              {x.endsWith(".document") ? "DOCX" : x.split("/")[1]}
            </option>
          ))}
        </select>
        <select
          aria-label={t("newest")}
          value={order}
          onChange={(e) => setOrder(e.target.value)}
        >
          {["newest", "name"].map((x) => (
            <option key={x} value={x}>
              {t(x)}
            </option>
          ))}
        </select>
        {!onChange && (
          <label>
            <input
              type="checkbox"
              checked={trash}
              onChange={(e) => {
                setTrash(e.target.checked);
                setEdit("");
              }}
            />{" "}
            {t("trash")}
          </label>
        )}
      </div>
      {error && <p role="alert">{t(error)}</p>}
      {busy ? (
        <p role="status">{t("progress")}…</p>
      ) : (
        !visible.length && <p>{t("noFiles")}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((a) => {
          const path = "/" + a.id;
          const url = base + path + "/file";
          const checked = selected.includes(a.id);
          return (
            <article
              key={a.id}
              className={
                "min-w-0 rounded-lg border p-3 " +
                (checked ? "ring-2 ring-blue-500" : "")
              }
            >
              {!trash && a.mime.startsWith("image/") && (
                <img
                  className="h-36 w-full object-contain"
                  src={url + "?variant=preview"}
                  alt={a.name}
                />
              )}
              {!trash && a.mime.startsWith("video/") && (
                <video
                  controls
                  className="h-36 w-full"
                  poster={url + "?variant=preview"}
                  src={url}
                />
              )}
              <p className="break-all font-semibold">
                {trash ? (
                  a.name
                ) : (
                  <a target="_blank" rel="noopener" href={url}>
                    {a.name}
                  </a>
                )}
              </p>
              <p className="text-sm">
                {a.author} · {Math.ceil(a.size / 1024)} KB{" "}
                {a.info.width && [a.info.width, a.info.height].join("×")}{" "}
                {a.info.duration}
              </p>
              <p className="break-words text-sm">
                {Object.values(a.details).filter(Boolean).join(" · ")}
              </p>
              {!trash && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {a.info.variants.map((x) => (
                    <a
                      key={x}
                      href={url + "?variant=" + x}
                      target="_blank"
                      rel="noopener"
                    >
                      {x === "square"
                        ? "1:1"
                        : x.startsWith("vertical")
                          ? "9:16"
                          : x === "web"
                            ? "WebP"
                            : "480px"}
                    </a>
                  ))}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {onChange ? (
                  <button
                    type="button"
                    aria-pressed={checked}
                    disabled={busy}
                    onClick={() =>
                      onChange(
                        checked
                          ? selected.filter((id) => id !== a.id)
                          : [...selected, a.id],
                      )
                    }
                  >
                    {t(checked ? "detach" : "choose")}
                  </button>
                ) : (
                  a.editable && (
                    <>
                      {!trash && (
                        <button
                          type="button"
                          onClick={() => {
                            setData(a.details);
                            setEdit(a.id);
                          }}
                        >
                          {t("metadata")}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (trash || confirm(t("remove") + "?"))
                            work(async () => {
                              await api(path + "/trash?deleted=" + !trash, {
                                method: "PUT",
                              });
                              setEdit("");
                            });
                        }}
                      >
                        {t(trash ? "restore" : "remove")}
                      </button>
                    </>
                  )
                )}
              </div>
            </article>
          );
        })}
      </div>
      {edit && (
        <div>
          {fields}
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              work(async () => {
                await api("/" + edit, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(data),
                });
                setData(defaults);
                setEdit("");
              })
            }
          >
            {t("save")}
          </button>
          <button
            type="button"
            onClick={() => {
              setEdit("");
              setData(defaults);
            }}
          >
            {t("cancel")}
          </button>
        </div>
      )}
    </section>
  );
}
