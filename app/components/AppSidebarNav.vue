<script setup lang="ts">
const emit = defineEmits<{ navigate: [] }>();

const route = useRoute();
const { user, logout } = useAuth();
const { summary: paymentQueue } = usePaymentReviewQueue();

const logoSrc = "/logo.png";

/** SVG path data per icon (24x24 viewBox, stroke icons). */
const ICONS: Record<string, string[]> = {
  dashboard: ["M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"],
  orders: ["M7 4h10l1 3H6l1-3Z", "M6 8h12v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8Z", "M10 12h4"],
  verification: ["M7 3h10v18H7V3Z", "M9 7h6M9 11h6M9 15h4"],
  leads: ["M4 6h16v12H4z", "m4 7 8 6 8-6"],
  siteLeads: ["M4 5h16v11H9l-5 4V5Z", "M8 9h8M8 12h5"],
  siteAnalytics: ["M4 20h16", "M7 20v-7M12 20V5M17 20v-10"],
  moderation: ["M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z", "M12 8v5M12 16h.01"],
  dishes: ["M5 11c1.5-4 12.5-4 14 0v1H5v-1Z", "M8 14v3a4 4 0 0 0 8 0v-3"],
  menus: ["M6 4h12v16H6z", "M9 8h6M9 12h6M9 16h4"],
  gallery: ["M4 5h16v14H4z", "m4 16 5-5 4 4 3-3 4 4"],
  users: [
    "M16 19v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1",
    "M10 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z",
    "M20 19v-1a3 3 0 0 0-2-2.8",
    "M16 4.2a3 3 0 0 1 0 5.6",
  ],
  server: ["M4 4h16v7H4z", "M4 13h16v7H4z", "M8 7.5h.01M8 16.5h.01"],
  downloads: ["M12 4v11", "m7 10 5 5 5-5", "M5 20h14"],
};

const navItems = [
  { to: "/", label: "Панель управления", key: "dashboard" },
  { to: "/orders", label: "Заказы", key: "orders" },
  { to: "/verification", label: "Верификация", key: "verification" },
  { to: "/leads", label: "Заявки поваров", key: "leads" },
  { to: "/site-leads", label: "Заявки с сайта", key: "siteLeads" },
  { to: "/site-analytics", label: "Аналитика сайта", key: "siteAnalytics" },
  { to: "/moderation", label: "Модерация", key: "moderation" },
  { to: "/dishes", label: "Блюда", key: "dishes" },
  { to: "/menus", label: "Меню", key: "menus" },
  { to: "/gallery", label: "Галерея", key: "gallery" },
  { to: "/users", label: "Пользователи", key: "users" },
  { to: "/server", label: "Сервер", key: "server" },
  { to: "/downloads", label: "Приложение (APK)", key: "downloads" },
] as const;

function isActive(path: string) {
  if (path === "/") return route.path === "/";
  return route.path === path || route.path.startsWith(`${path}/`);
}
</script>

<template>
  <aside class="flex h-full w-full flex-col font-sans text-[#2f2f2f]" aria-label="Tap Tamak CRM">
    <header class="mb-4 flex items-center gap-3 px-1">
      <img :src="logoSrc" alt="TapTamaq" width="44" height="44" class="h-11 w-11 shrink-0 object-contain" />
      <div class="min-w-0">
        <p class="m-0 text-base font-bold leading-tight">TapTamaq Admin</p>
        <p v-if="user" class="m-0 truncate text-xs text-neutral-500">{{ user.firstName }}</p>
      </div>
    </header>

    <nav class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto" aria-label="Основное меню">
      <NuxtLink v-for="item in navItems" :key="item.key" :to="item.to"
        class="flex h-11 items-center gap-3 rounded-xl px-3 text-[14.5px] font-semibold no-underline transition-colors"
        :class="isActive(item.to) ? 'bg-[#0d6a99]/10 text-[#0d6a99]' : 'text-[#4a4a4a] hover:bg-neutral-100'"
        @click="emit('navigate')">
        <svg class="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path v-for="(d, i) in ICONS[item.key]" :key="i" :d="d" />
        </svg>
        <span class="truncate">{{ item.label }}</span>
        <span v-if="item.key === 'orders' && paymentQueue.waiting > 0"
          class="ml-auto min-w-6 rounded-full px-1.5 text-center text-xs font-bold leading-6 tabular-nums text-white"
          :class="paymentQueue.overdue > 0 ? 'bg-red-600' : 'bg-[#0d6a99]'"
          :title="paymentQueue.overdue > 0
            ? `Чеков на проверке: ${paymentQueue.waiting}, просрочено: ${paymentQueue.overdue}`
            : `Чеков на проверке: ${paymentQueue.waiting}`">
          {{ paymentQueue.waiting }}
        </span>
      </NuxtLink>
    </nav>

    <button type="button"
      class="mt-3 flex h-11 cursor-pointer items-center gap-3 rounded-xl border-0 bg-transparent px-3 text-[14.5px] font-semibold text-neutral-500 hover:bg-neutral-100"
      @click="logout">
      <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />
      </svg>
      Выйти
    </button>
  </aside>
</template>
