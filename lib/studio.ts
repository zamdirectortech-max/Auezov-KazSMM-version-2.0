import { API_URL, type AuthUser } from "./backend-api";
export const networks = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  shorts: "YouTube Shorts",
  telegram: "Telegram",
  linkedin: "LinkedIn",
};
export const roles = [
  "SUPER_ADMIN",
  "ADMIN",
  "HEAD",
  "MANAGER",
  "AUTHOR",
  "ANALYST",
];
export const categories = [
  "news",
  "education",
  "science",
  "student",
  "international",
  "achievement",
  "event",
  "announcement",
  "admission",
  "sport",
  "culture",
  "interview",
  "greetings",
  "urgent",
  "other",
];
export const statuses = [
  "DRAFT",
  "REVIEW",
  "CHANGES",
  "REJECTED",
  "APPROVED",
  "SCHEDULED",
  "WAITING",
  "PUBLISHING",
  "PUBLISHED",
  "PARTIAL",
  "FAILED",
  "CANCELLED",
  "ARCHIVED",
  "MOCK",
];
export type Person = AuthUser & { departments: string[]; is_active: boolean };
export type Dept = { name: string; id: string; kind: string };
export type Metrics = Record<string, number>;
export type Content = {
  title: string;
  body: string;
  language: string;
  category: string;
  topic: string;
  goal: string;
  audience: string;
  tags: string;
  mentions: string;
  link: string;
  location: string;
  event: string;
  zone: string;
  assignee: string;
  reviewer: string;
  campaign: string;
  note: string;
  translations: Record<string, string>;
  variants: Record<string, string>;
  media: string[];
  demoMetrics?: Metrics;
};
export type Result = {
  platform: string;
  status: string;
  attempts: number;
  error?: string;
  metrics?: Metrics;
};
export type Post = {
  id: string;
  author: string;
  department: string;
  data: Content;
  created: string;
  updated: string;
  revision: number;
  status: string;
  stage: number;
  steps: string[];
  due?: string;
  results: Result[];
};
export type Entry = {
  id: string;
  kind: string;
  department: string;
  updated: string;
  data: {
    title: string;
    body: string;
    priority: string;
    assignee: string;
    deadline: string;
    media: string[];
    post: string;
    comment: string;
    steps: string[];
    status: string;
  };
};
export type History = {
  id: string;
  actor: string;
  action: string;
  comment: string;
  post: string;
  created: string;
  data: Content;
};
export type Event = {
  id: string;
  department: string;
  actor: string;
  recipient: string;
  action: string;
  object_id: string;
  created: string;
  read: boolean;
  ip: string;
  agent: string;
};
export type Space = {
  posts: Post[];
  versions: History[];
  records: Entry[];
  events: Event[];
  users: Person[];
  departments: Dept[];
  me: Person;
};
export type Translate = (key: string) => string;
export type Context = Space & {
  t: Translate;
  dep: string;
  admin: boolean;
  lead: boolean;
  editor: boolean;
  busy: boolean;
  run: (fn: () => Promise<unknown>, dest?: string) => Promise<void>;
};
export const empty: Content = {
  title: "",
  body: "",
  category: "news",
  language: "kk",
  topic: "",
  goal: "",
  audience: "",
  tags: "",
  mentions: "",
  link: "",
  location: "",
  event: "",
  zone: "Asia/Almaty",
  assignee: "",
  reviewer: "",
  campaign: "",
  note: "",
  translations: {},
  variants: {},
  media: [],
};
let refreshing: Promise<Response> | undefined;
export async function api<T = unknown>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
  retry = true,
): Promise<T> {
  const url = API_URL + "/api/v1/" + path;
  const r = await fetch(url, {
    credentials: "include",
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(25000),
  });
  if (r.status === 401 && retry && !path.startsWith("auth/login")) {
    refreshing ??= fetch(API_URL + "/api/v1/auth/refresh", {
      method: "POST",
      credentials: "include",
      signal: AbortSignal.timeout(10000),
    }).finally(() => {
      refreshing = undefined;
    });
    if ((await refreshing).ok) return api<T>(path, body, method, false);
    location.assign("/login");
  }
  const response = await r.json().catch(() => null);
  if (!r.ok)
    throw new Error(
      typeof response?.detail === "string"
        ? response.detail
        : r.status === 422
          ? "missingFields"
          : "error",
    );
  return response;
}
export function localTime(date: string, zone = "Asia/Almaty") {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(date));
  return parts.replace(" ", "T");
}
export function utc(value: string, zone: string) {
  const time = Date.parse(value + ":00Z");
  const shifted = Date.parse(
    localTime(new Date(time).toISOString(), zone) + ":00Z",
  );
  return new Date(time + time - shifted).toISOString();
}
export function change(
  p: Post,
  action: string,
  extra: Record<string, unknown> = {},
) {
  return api("studio/posts", {
    id: p.id,
    department: p.department,
    revision: p.revision,
    action,
    ...extra,
  });
}
