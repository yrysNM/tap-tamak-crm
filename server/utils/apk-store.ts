import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import { join } from "node:path";
import type { H3Event } from "h3";

/**
 * Android builds for the CRM "Приложение (APK)" page.
 * Files live in runtimeConfig.apkDir (on the VM: deploy/data/apk mounted at /data/apk).
 * Each `<name>.apk` may have a `<name>.apk.json` sidecar: { "notes": "..." }.
 */

export type ApkFile = {
  name: string;
  size: number;
  uploadedAt: string;
  notes: string;
};

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,120}\.apk$/;

export function apkDir(event: H3Event): string {
  return String(useRuntimeConfig(event).apkDir || "/data/apk");
}

export function checkApkName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (!NAME_RE.test(name) || name.includes("..")) {
    throw createError({ statusCode: 400, statusMessage: "Bad file name (use letters, digits, . _ + - and .apk)" });
  }
  return name;
}

export async function listApks(event: H3Event): Promise<ApkFile[]> {
  const dir = apkDir(event);
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return [];
  }
  const out: ApkFile[] = [];
  for (const name of names) {
    if (!NAME_RE.test(name)) continue;
    try {
      const st = await fs.stat(join(dir, name));
      if (!st.isFile()) continue;
      let notes = "";
      try {
        const meta = JSON.parse(await fs.readFile(join(dir, `${name}.json`), "utf8"));
        if (meta && typeof meta.notes === "string") notes = meta.notes;
      } catch {
        /* no sidecar */
      }
      out.push({ name, size: st.size, uploadedAt: st.mtime.toISOString(), notes });
    } catch {
      /* skip unreadable */
    }
  }
  return out.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

/* ---------- admin check (token validated against the backend, cached briefly) ---------- */

const adminCache = new Map<string, number>();
const ADMIN_TTL_MS = 5 * 60 * 1000;

/** Requires a Bearer token that the backend accepts for an ADMIN-only endpoint. */
export async function requireAdmin(event: H3Event): Promise<void> {
  const header = getHeader(event, "authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw createError({ statusCode: 401, statusMessage: "Unauthorized" });

  const key = createHash("sha256").update(token).digest("hex");
  const until = adminCache.get(key);
  if (until && until > Date.now()) return;

  const c = useRuntimeConfig(event);
  const base = String(c.apiInternalBase || c.public.apiBase).replace(/\/$/, "");
  try {
    await $fetch(`${base}/api/v1/crm/users`, {
      query: { page: 1, limit: 1 },
      headers: { Authorization: `Bearer ${token}` },
      timeout: 10_000,
    });
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 401) throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
    if (status === 403) throw createError({ statusCode: 403, statusMessage: "Admins only" });
    throw createError({ statusCode: 502, statusMessage: "Auth check failed" });
  }
  if (adminCache.size > 500) adminCache.clear();
  adminCache.set(key, Date.now() + ADMIN_TTL_MS);
}

/* ---------- short-lived signed download links (a phone browser can't send a Bearer header) ---------- */

const LINK_TTL_S = 15 * 60;
let fallbackSecret: Buffer | null = null;

function linkSecret(event: H3Event): Buffer {
  const s = String(useRuntimeConfig(event).sessionSecret || process.env.SESSION_SECRET || "");
  if (s) return Buffer.from(`apk:${s}`);
  fallbackSecret ??= randomBytes(32);
  return fallbackSecret;
}

function sign(event: H3Event, name: string, exp: number): string {
  return createHmac("sha256", linkSecret(event)).update(`${name}\n${exp}`).digest("base64url");
}

export function signedApkUrl(event: H3Event, name: string): string {
  const exp = Math.floor(Date.now() / 1000) + LINK_TTL_S;
  const q = new URLSearchParams({ exp: String(exp), sig: sign(event, name, exp) });
  return `/api/app-files/${encodeURIComponent(name)}?${q}`;
}

export function verifyApkLink(event: H3Event, name: string, expRaw: unknown, sigRaw: unknown): void {
  const exp = Number(expRaw);
  const sig = typeof sigRaw === "string" ? sigRaw : "";
  const bad = () => createError({ statusCode: 403, statusMessage: "Link expired, open the downloads page again" });
  if (!Number.isFinite(exp) || exp < Date.now() / 1000 || !sig) throw bad();
  const want = Buffer.from(sign(event, name, exp));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) throw bad();
}
