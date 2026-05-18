// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['ant-design-vue/dist/reset.css'],
  modules: ['@nuxtjs/tailwindcss'],
  tailwindcss: {
    cssPath: '~/assets/css/tailwind.css',
  },
  runtimeConfig: {
    public: {
      apiBase: process.env.NODE_ENV === 'production'
          ? 'https://tap-tamak-production.up.railway.app'
          : 'http://localhost:3000',
    },
    sessionSecret: '',
    adminPasswordHash: '',
    adminPassword: '',
    tildaWebhookSecret: '',
    tildaPublicKey: 'f4w0hauo1zihex93z7jv',
    tildaSecretKey: '38dc28a0468316131884',
    tildaProjectId: '22843143',
  },
})
