// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  app: {
    head: {
      htmlAttrs: { lang: 'ru' },
      title: 'TapTamaq Admin',
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },
  css: ['ant-design-vue/dist/reset.css'],
  modules: ['@nuxtjs/tailwindcss', '@ant-design-vue/nuxt'],
  tailwindcss: {
    cssPath: '~/assets/css/tailwind.css',
  },
  runtimeConfig: {
    public: {
      apiBase:
        process.env.NUXT_PUBLIC_API_BASE ??
        (process.env.NODE_ENV === 'production'
          ? 'https://api.taptamak.duckdns.org'
          : 'http://localhost:3000'),
    },
    sessionSecret: '',
    adminPasswordHash: '',
    adminPassword: '',
    tildaWebhookSecret: '',
    tildaPublicKey: 'f4w0hauo1zihex93z7jv',
    tildaSecretKey: '38dc28a0468316131884',
    tildaProjectId: '22843143',
    /** Folder with Android builds (*.apk) shown on /downloads. Mounted from the VM: ./data/apk */
    apkDir: '/data/apk',
    /** Backend URL as seen from the CRM server (docker: http://api:3000). Empty = public apiBase. */
    apiInternalBase: '',
  },
})
