<script setup lang="ts">
const route = useRoute();

/** Figma asset: TapTamak logo (MCP CDN; refresh from design if expired). */
const logoSrc =
  "https://www.figma.com/api/mcp/asset/ae87050c-3a10-4f97-8116-e1f2a1f3076a";

const navItems = [
  { to: "/", label: "Dashboard", key: "dashboard" },
  { to: "/verification", label: "Verification", key: "verification" },
  { to: "/orders", label: "Orders", key: "orders" },
  { to: "/dishes", label: "Dishes", key: "dishes" },
  { to: "/menus", label: "Menus", key: "menus" },
  { to: "/gallery", label: "Gallery", key: "gallery" },
] as const;

function isActive(path: string) {
  if (path === "/") return route.path === "/";
  return route.path === path || route.path.startsWith(`${path}/`);
}
</script>

<template>
  <aside
    class="flex h-full min-h-0 w-full max-w-[320px] shrink-0 flex-col font-sans text-[#2f2f2f] lg:max-w-[284px]"
    aria-label="Tap Tamak CRM"
  >
    <div
      class="flex min-h-0 flex-1 flex-col rounded-[28px] border border-[rgba(236,230,216,0.9)] bg-[rgba(255,255,255,0.72)] p-[18px] shadow-[0px_10px_30px_0px_rgba(46,46,46,0.06)] backdrop-blur-[5px] lg:my-4 lg:ml-4 lg:min-h-[calc(100vh-2rem)]"
    >
      <header class="mb-6 flex gap-3">
        <div
          class="flex h-[46px] w-[47px] shrink-0 items-center justify-center rounded-[14px] border border-[rgba(0,0,0,0.06)] bg-[#f8f6f0] shadow-[0px_8px_20px_0px_rgba(107,142,35,0.25)]"
        >
          <div class="relative h-[26px] w-[24px] overflow-hidden">
            <img
              :src="logoSrc"
              alt=""
              width="24"
              height="26"
              class="absolute left-1/2 top-1/2 h-[180%] w-[170%] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain"
            />
          </div>
        </div>
        <div class="min-w-0 pt-0.5">
          <p class="text-[17px] font-bold leading-tight tracking-tight text-[#2f2f2f]">
            TapTamak Admin
          </p>
          <p class="mt-0.5 text-[11px] leading-snug text-[#777]">
            Tap Tamak CRM console
          </p>
        </div>
      </header>

      <nav class="flex min-h-0 flex-1 flex-col gap-2" aria-label="Primary">
        <NuxtLink
          v-for="item in navItems"
          :key="item.key"
          :to="item.to"
          class="group flex h-[62px] items-center gap-3 rounded-2xl px-3.5 no-underline transition-colors"
          :class="
            isActive(item.to)
              ? 'bg-[rgba(107,142,35,0.12)] text-[#6b8e23]'
              : 'text-[#4a4a4a] hover:bg-neutral-50'
          "
        >
          <span
            class="flex size-[34px] shrink-0 items-center justify-center rounded-xl transition-colors"
            :class="
              isActive(item.to)
                ? 'bg-[rgba(107,142,35,0.14)] text-[#6b8e23]'
                : 'bg-[#f8f6f0] text-[#4a4a4a] group-hover:bg-[#f0ede4]'
            "
          >
            <!-- icons: 20x20 viewBox -->
            <svg
              v-if="item.key === 'dashboard'"
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" />
            </svg>
            <svg
              v-else-if="item.key === 'verification'"
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <path d="M7 3h10v18H7V3Z" />
              <path d="M9 7h6M9 11h6M9 15h4" />
            </svg>
            <svg
              v-else-if="item.key === 'orders'"
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <path d="M7 4h10l1 3H6l1-3Z" />
              <path d="M6 8h12v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8Z" />
              <path d="M10 12h4" />
            </svg>
            <svg
              v-else-if="item.key === 'dishes'"
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <path d="M5 11c1.5-4 12.5-4 14 0v1H5v-1Z" />
              <path d="M8 14v3a4 4 0 0 0 8 0v-3" />
            </svg>
            <svg
              v-else-if="item.key === 'menus'"
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <path d="M6 4h12v16H6z" />
              <path d="M9 8h6M9 12h6M9 16h4" />
            </svg>
            <svg
              v-else
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <rect x="4" y="5" width="16" height="14" rx="2" />
              <circle cx="9" cy="10" r="1.2" fill="currentColor" stroke="none" />
              <path d="m15 14-2 2-1-1" />
            </svg>
          </span>
          <span
            class="truncate text-left text-[14.5px] font-bold leading-none tracking-tight"
          >
            {{ item.label }}
          </span>
        </NuxtLink>
      </nav>

      <div
        class="mt-6 rounded-[22px] border border-[#ece6d8] bg-gradient-to-b from-white to-[#fcfaf5] p-4 shadow-[0px_10px_15px_rgba(46,46,46,0.06)]"
      >
        <div class="flex gap-3">
          <div
            class="flex h-[46px] w-[39px] shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#ffd7b0] to-[#ffc082] text-[15px] font-bold text-[#8a4d16]"
            aria-hidden="true"
          >
            TT
          </div>
          <div class="min-w-0">
            <p class="text-[14.5px] font-bold leading-tight text-[#2e2e2e]">
              Admin
            </p>
            <p class="mt-0.5 text-[11px] leading-snug text-[#777]">
              Operations access
            </p>
          </div>
        </div>
        <div
          class="mt-3 flex items-center gap-2 rounded-full bg-[rgba(107,142,35,0.1)] px-3 py-2.5"
        >
          <span
            class="size-[6px] shrink-0 rounded-sm bg-[#6b8e23]"
            aria-hidden="true"
          />
          <p class="text-[11px] font-bold leading-snug text-[#6b8e23]">
            All systems operational
          </p>
        </div>
      </div>
    </div>
  </aside>
</template>
