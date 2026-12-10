/**
 * Lists Android builds (APK files) published as GitHub Releases, newest first.
 * The CRM "Приложение" page uses this so new builds can be installed straight from a phone.
 *
 * Repo is set by NUXT_APP_RELEASES_REPO (default: yrysNM/tap-tamak-crm).
 * NUXT_GITHUB_TOKEN is optional: only needed if the repo is private or to lift the
 * 60 requests/hour limit of anonymous GitHub API calls (results are cached for 2 minutes anyway).
 */

type GhAsset = {
  id: number;
  name: string;
  size: number;
  download_count: number;
  browser_download_url: string;
  updated_at: string;
};

type GhRelease = {
  id: number;
  tag_name: string;
  name: string | null;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  created_at: string;
  html_url: string;
  assets: GhAsset[];
};

export type AppRelease = {
  id: number;
  tag: string;
  name: string;
  notes: string;
  prerelease: boolean;
  publishedAt: string;
  url: string;
  apks: { id: number; name: string; size: number; downloads: number; url: string }[];
};

const CACHE_MS = 2 * 60 * 1000;
let cache: { at: number; repo: string; data: AppRelease[] } | null = null;

export default defineEventHandler(async (event) => {
  requireSession(event);

  const c = useRuntimeConfig(event);
  const repo = String(c.appReleasesRepo || "yrysNM/tap-tamak-crm");
  const token = String(c.githubToken || "");
  const fresh = getQuery(event).fresh === "1";

  if (!fresh && cache && cache.repo === repo && Date.now() - cache.at < CACHE_MS) {
    return cache.data;
  }

  let raw: GhRelease[];
  try {
    raw = await $fetch<GhRelease[]>(`https://api.github.com/repos/${repo}/releases`, {
      query: { per_page: 30 },
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "tap-tamak-crm",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch (e) {
    // Serve stale data rather than nothing if GitHub is briefly unavailable or rate-limited.
    if (cache && cache.repo === repo) return cache.data;
    const status = (e as { statusCode?: number }).statusCode;
    throw createError({
      statusCode: 502,
      statusMessage: `GitHub releases unavailable${status ? ` (${status})` : ""}`,
    });
  }

  const data: AppRelease[] = raw
    .filter((r) => !r.draft)
    .map((r) => ({
      id: r.id,
      tag: r.tag_name,
      name: (r.name || r.tag_name).trim(),
      notes: (r.body || "").trim(),
      prerelease: r.prerelease,
      publishedAt: r.published_at || r.created_at,
      url: r.html_url,
      apks: r.assets
        .filter((a) => a.name.toLowerCase().endsWith(".apk"))
        .map((a) => ({
          id: a.id,
          name: a.name,
          size: a.size,
          downloads: a.download_count,
          url: a.browser_download_url,
        })),
    }))
    .filter((r) => r.apks.length > 0)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  cache = { at: Date.now(), repo, data };
  return data;
});
