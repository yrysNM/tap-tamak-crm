/** Types and thresholds for the "Сервер" page (GET /api/v1/crm/server-metrics). */

export type ServerMetricRange = "1h" | "24h" | "7d";

export type ServerMetricPoint = {
  /** Start of the bucket, unix seconds */
  t: number;
  cpu: number | null;
  /** Busiest minute of the bucket */
  cpuMax: number | null;
  steal: number | null;
  mem: number | null;
  memMax: number | null;
  swap: number | null;
  requestsPerMinute: number;
  requestsMax: number;
  errors: number;
  p95Ms: number | null;
};

export type ServerMetrics = {
  current: {
    checkedAt: string;
    cpu: { usedPercent: number; stealPercent: number } | null;
    cpuCount: number;
    loadAverage: [number, number, number] | null;
    memory: { memTotal: number; memUsed: number; swapTotal: number; swapUsed: number } | null;
    disk: { used: number; total: number } | null;
    database: { pingMs: number; sizeBytes: number; connections: number; maxConnections: number };
    hostUptimeSeconds: number;
    apiUptimeSeconds: number;
    apiMemoryBytes: number;
  };
  history: {
    range: ServerMetricRange;
    bucketSeconds: number;
    from: number;
    to: number;
    points: ServerMetricPoint[];
  };
};

export type ServerLevel = "ok" | "warning" | "critical";

export const SERVER_LEVELS: Record<ServerLevel, { label: string; color: string; track: string }> = {
  ok: { label: "Норма", color: "#0d6a99", track: "#d6e6ee" },
  warning: { label: "Высокая", color: "#d48806", track: "#fbeccb" },
  critical: { label: "Критично", color: "#cf2f30", track: "#f8d9d9" },
};

/** Percent from which a resource is shown as high and as critical. */
export const SERVER_THRESHOLDS = {
  cpu: [75, 90],
  mem: [85, 95],
  swap: [60, 85],
  disk: [80, 90],
} as const;

export function serverLevel(key: keyof typeof SERVER_THRESHOLDS, percent: number | null): ServerLevel {
  const [warning, critical] = SERVER_THRESHOLDS[key];
  if (percent == null || percent < warning) return "ok";
  return percent < critical ? "warning" : "critical";
}

export function serverPercent(used: number, total: number): number | null {
  return total > 0 ? (used / total) * 100 : null;
}

const NUMBER = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });

export function serverNumber(n: number): string {
  return NUMBER.format(n);
}

export function serverBytes(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  return mb < 1024 ? `${Math.round(mb)} МБ` : `${NUMBER.format(mb / 1024)} ГБ`;
}

/** "12 дн 4 ч", "3 ч 20 мин", "5 мин". */
export function serverUptime(seconds: number): string {
  const min = Math.floor(seconds / 60);
  if (min < 1) return "меньше минуты";
  if (min < 24 * 60) return crmMinutes(min);
  const h = Math.floor(min / 60);
  return h % 24 ? `${Math.floor(h / 24)} дн ${h % 24} ч` : `${h / 24} дн`;
}
