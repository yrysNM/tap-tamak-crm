/**
 * External API origin without trailing slash (`runtimeConfig.public.apiBase`).
 */
export function useApiBase() {
  const config = useRuntimeConfig();
  return computed(() => config.public.apiBase.replace(/\/$/, ""));
}
