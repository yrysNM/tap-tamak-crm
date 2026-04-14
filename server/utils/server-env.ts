import type { H3Event } from 'h3'

/** runtimeConfig (NUXT_*) plus legacy names from .env.example */
export function getServerEnv(event: H3Event) {
  const c = useRuntimeConfig(event)
  return {
    sessionSecret: c.sessionSecret || process.env.SESSION_SECRET,
    adminPasswordHash: c.adminPasswordHash || process.env.ADMIN_PASSWORD_HASH,
    adminPassword: c.adminPassword || process.env.ADMIN_PASSWORD,
    tildaWebhookSecret: c.tildaWebhookSecret || process.env.TILDA_WEBHOOK_SECRET,
    tildaPublicKey: c.tildaPublicKey || process.env.TILDA_PUBLIC_KEY,
    tildaSecretKey: c.tildaSecretKey || process.env.TILDA_SECRET_KEY,
    tildaProjectId: c.tildaProjectId || process.env.TILDA_PROJECT_ID,
  }
}
