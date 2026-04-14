import type { H3Event } from "h3";

/** Requires `Authorization: Bearer <accessToken>` (from external auth API login). */
export function requireSession(event: H3Event) {
  const auth = getHeader(event, "authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }
}
