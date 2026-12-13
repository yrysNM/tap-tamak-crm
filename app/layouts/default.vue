<script setup lang="ts">
const menuOpen = ref(false);
const route = useRoute();
watch(() => route.fullPath, () => (menuOpen.value = false));

const paymentQueue = usePaymentReviewQueue();
useHead({
  titleTemplate: computed(() => (paymentQueue.summary.value.waiting > 0 ? `(${paymentQueue.summary.value.waiting}) %s` : "%s")),
});
let stopQueue = () => {};
onMounted(() => (stopQueue = paymentQueue.start()));
onBeforeUnmount(() => stopQueue());
</script>

<template>
  <div class="min-h-screen bg-[#f7f5f0] lg:flex">
    <!-- Mobile top bar -->
    <header
      class="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-black/5 bg-[#f7f5f0]/95 px-3 backdrop-blur lg:hidden">
      <button type="button" aria-label="Открыть меню"
        class="flex size-10 cursor-pointer items-center justify-center rounded-xl border-0 bg-white shadow-sm"
        @click="menuOpen = true">
        <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <img src="/logo.png" alt="" width="32" height="32" class="h-8 w-8 object-contain" />
      <span class="font-bold">TapTamaq Admin</span>
    </header>

    <a-drawer v-model:open="menuOpen" placement="left" :width="280" :closable="false"
      :body-style="{ padding: '16px 12px' }" class="lg:hidden">
      <AppSidebarNav @navigate="menuOpen = false" />
    </a-drawer>

    <!-- Desktop sidebar -->
    <div class="hidden w-[260px] shrink-0 lg:block">
      <div
        class="sticky top-4 m-4 mr-0 h-[calc(100vh-2rem)] rounded-3xl border border-[#ece6d8] bg-white/80 p-4 shadow-[0_10px_30px_rgba(46,46,46,0.06)]">
        <AppSidebarNav />
      </div>
    </div>

    <main class="min-h-[calc(100vh-3.5rem)] min-w-0 flex-1 bg-white sm:m-4 sm:rounded-3xl sm:shadow-sm lg:min-h-0">
      <slot />
    </main>
  </div>
</template>
