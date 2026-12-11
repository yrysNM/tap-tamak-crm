/** Shared CRM helpers (auto-imported by Nuxt from app/utils). */

export type CrmListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

/** Backend wraps every response in `{ data }`; return the inner payload. */
export function crmUnwrap<T = Record<string, unknown>>(raw: unknown): T | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if ("data" in obj && obj.data && typeof obj.data === "object") return obj.data as T;
  return obj as T;
}

export function crmMeta(raw: unknown, page: number, limit: number): CrmListMeta {
  const m = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const num = (v: unknown, fb: number) => {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : fb;
  };
  const total = num(m.total, 0);
  const lim = num(m.limit, limit);
  return {
    page: num(m.page, page),
    limit: lim,
    total,
    totalPages: Math.max(1, num(m.totalPages, Math.ceil(total / Math.max(1, lim)))),
  };
}

export function crmMoney(value: unknown): string {
  if (value == null || value === "") return "—";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "KZT",
    maximumFractionDigits: 0,
  }).format(n);
}

export function crmDate(value: unknown, withTime = true): string {
  if (value == null || value === "") return "—";
  const d = new Date(value as string);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}

export function crmFullName(u: unknown): string {
  if (!u || typeof u !== "object") return "";
  const o = u as Record<string, unknown>;
  return [o.firstName, o.lastName]
    .filter((x) => typeof x === "string" && x.trim())
    .join(" ")
    .trim();
}

export function crmError(e: unknown, fallback = "Ошибка запроса"): string {
  if (e && typeof e === "object" && "data" in e) {
    const d = (e as { data?: { message?: unknown; error?: unknown } }).data;
    if (Array.isArray(d?.message)) return d.message.map(String).join(". ");
    if (typeof d?.message === "string" && d.message.trim()) return d.message;
    if (typeof d?.error === "string" && d.error.trim()) return d.error;
  }
  if (e instanceof Error && e.message.trim()) return e.message;
  return fallback;
}

/** Turn a stored upload path (`orders/x.jpg`, `/api/v1/uploads/...`, or full URL) into a URL. */
export function crmAssetUrl(apiBase: string, raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "";
  const s = raw.trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("/api/")) return `${apiBase}${s}`;
  const clean = s.replace(/^\/+/, "").replace(/^api\/v1\/uploads\//i, "").replace(/^uploads\//i, "");
  return `${apiBase}/api/v1/uploads/${clean}`;
}

export function crmIsPdf(url: string): boolean {
  return /\.pdf($|\?)/i.test(url);
}

/** `tel:` href from a phone string, or "" when empty. */
export function crmTel(phone: unknown): string {
  if (typeof phone !== "string") return "";
  const digits = phone.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
}

/** Dot colors for status options in UiSelect (match the a-tag colors). */
export const CRM_ORDER_STATUS_DOT: Record<string, string> = {
  AWAITING_PAYMENT: "#d4a106",
  AWAITING_COOK_ACCEPTANCE: "#e26c1f",
  PENDING: "#a3a3a3",
  CONFIRMED: "#1677ff",
  COOKING: "#0d6a99",
  READY: "#13a8a8",
  ON_THE_WAY: "#2f54eb",
  DELIVERED: "#52c41a",
  CANCELLED: "#f5222d",
};

export const CRM_PAYMENT_STATUS_DOT: Record<string, string> = {
  PENDING: "#a3a3a3",
  PROCESSING: "#d4a106",
  COMPLETED: "#52c41a",
  FAILED: "#f5222d",
  REFUNDED: "#722ed1",
};

export const CRM_VERIFICATION_STATUS_DOT: Record<string, string> = {
  PENDING: "#a3a3a3",
  UNDER_REVIEW: "#d4a106",
  APPROVED: "#52c41a",
  REJECTED: "#f5222d",
};
