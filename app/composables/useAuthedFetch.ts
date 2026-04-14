import type { UseFetchOptions } from "nuxt/app";
import type { FetchContext } from "ofetch";

/** ofetch / $fetch error shape */
export function isUnauthorizedError(err: unknown): boolean {
  if (err === null || err === undefined || typeof err !== "object") return false;
  const o = err as Record<string, unknown>;
  if (o.statusCode === 401 || o.status === 401) return true;
  if (o.data && typeof o.data === "object") {
    const status = (o.data as { statusCode?: number }).statusCode;
    if (status === 401) return true;
  }
  return false;
}

/** Normalize to Headers and set Authorization (ofetch may type `headers` as Headers). */
function setBearerHeader(
  ctx: { options: { headers?: HeadersInit } },
  token: string,
) {
  const raw = ctx.options.headers;
  const headers =
    raw instanceof Headers ? raw : new Headers(raw ?? undefined);
  headers.set("Authorization", `Bearer ${token}`);
  ctx.options.headers = headers;
}

/**
 * Calls same-origin `/api/*` routes with Bearer token from external auth login.
 * On 401, refreshes tokens via `/api/v1/auth/refresh` and retries once.
 */
export function useAuthedFetch<T>(
  url: string | (() => string),
  options: UseFetchOptions<T> = {},
) {
  const auth = useAuth();
  const { onRequest: userOnRequest, ...rest } = options;

  const result = useFetch<T>(url, {
    ...(rest as object),
    server: false,
    credentials: "omit",
    async onRequest(ctx: FetchContext<T>) {
      if (userOnRequest) {
        const hooks = Array.isArray(userOnRequest)
          ? userOnRequest
          : [userOnRequest];
        for (const fn of hooks) {
          if (typeof fn === "function") await fn(ctx);
        }
      }
      const t = auth.accessToken.value;
      if (t) setBearerHeader(ctx, t);
    },
  } as never);

  const attemptedRefresh = ref(false);

  watch(
    () => result.error.value,
    async (err) => {
      if (!err) {
        attemptedRefresh.value = false;
        return;
      }
      if (!isUnauthorizedError(err)) return;
      if (attemptedRefresh.value) {
        await auth.logout();
        return;
      }
      if (!auth.refreshToken.value) {
        await auth.logout();
        return;
      }
      attemptedRefresh.value = true;
      try {
        await auth.refreshSession();
        await result.refresh();
      } catch {
        await auth.logout();
      }
    },
    { flush: "post" },
  );

  return result;
}

/**
 * External auth API `$fetch` with Bearer + one refresh+retry on 401 (gallery upload, etc.).
 */
export function useAuthedApiFetch() {
  const auth = useAuth();

  async function fetchWithAuthRetry<T>(
    url: string,
    options: Record<string, unknown> = {},
  ): Promise<T> {
    const { onRequest: userOnRequest, ...rest } = options;

    const run = () =>
      $fetch<T>(url, {
        ...rest,
        async onRequest(ctx) {
          if (typeof userOnRequest === "function") {
            await userOnRequest(ctx);
          }
          const t = auth.accessToken.value;
          if (t) setBearerHeader(ctx, t);
        },
      } as Parameters<typeof $fetch>[1]);

    try {
      return (await run()) as T;
    } catch (e) {
      if (!isUnauthorizedError(e) || !auth.refreshToken.value) {
        if (isUnauthorizedError(e)) await auth.logout();
        throw e;
      }
      try {
        await auth.refreshSession();
      } catch {
        await auth.logout();
        throw e;
      }
      try {
        return (await run()) as T;
      } catch (e2) {
        if (isUnauthorizedError(e2)) await auth.logout();
        throw e2;
      }
    }
  }

  return { fetchWithAuthRetry };
}
