<script setup lang="ts">
type ReleaseApk = { id: number; name: string; size: number; downloads: number; url: string };
type AppRelease = {
  id: number;
  tag: string;
  name: string;
  notes: string;
  prerelease: boolean;
  publishedAt: string;
  url: string;
  apks: ReleaseApk[];
};

const fresh = ref(false);
const { data, pending, error, refresh } = useAuthedFetch<AppRelease[]>("/api/app-releases", {
  query: computed(() => (fresh.value ? { fresh: "1" } : {})),
});

const releases = computed(() => data.value ?? []);
const latest = computed(() => releases.value[0] ?? null);
const older = computed(() => releases.value.slice(1));

async function reload() {
  fresh.value = true;
  await refresh();
}

function sizeMb(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

const errorText = computed(() =>
  error.value ? "Не удалось загрузить список версий. Попробуйте обновить через минуту." : "",
);
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-5 sm:px-6 md:px-8">
    <header class="mb-4 flex items-center justify-between gap-3">
      <h1 class="m-0 text-xl font-semibold sm:text-2xl">Приложение (APK)</h1>
      <a-button :loading="pending" @click="reload">Обновить</a-button>
    </header>

    <p class="mb-4 mt-0 text-sm text-neutral-600">
      Новые сборки Android-приложения. Откройте эту страницу на телефоне, нажмите «Скачать», затем откройте
      скачанный файл и нажмите «Установить». Если телефон спросит, разрешите установку из браузера.
    </p>

    <a-alert v-if="errorText" type="error" :message="errorText" show-icon class="mb-4" />

    <div v-if="pending && !releases.length" class="flex justify-center py-12"><a-spin /></div>
    <a-empty v-else-if="!releases.length && !errorText" description="Пока нет ни одной версии" class="py-8" />

    <template v-else-if="latest">
      <section class="mb-6 rounded-2xl border border-[#0d6a99]/25 bg-[#0d6a99]/5 p-4 sm:p-5">
        <div class="mb-1 flex flex-wrap items-center gap-2">
          <a-tag color="blue" class="m-0">Последняя</a-tag>
          <a-tag v-if="latest.prerelease" color="orange" class="m-0">Тестовая</a-tag>
          <span class="text-xs text-neutral-500">{{ crmDate(latest.publishedAt) }}</span>
        </div>
        <h2 class="m-0 text-lg font-semibold">{{ latest.name }}</h2>
        <p v-if="latest.notes" class="mb-0 mt-2 whitespace-pre-line text-sm text-neutral-700">{{ latest.notes }}</p>

        <div class="mt-4 flex flex-col gap-2">
          <a v-for="apk in latest.apks" :key="apk.id" :href="apk.url" rel="noopener"
            class="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0d6a99] px-4 py-3 text-center text-base font-semibold text-white no-underline hover:bg-[#0b5a82] hover:text-white">
            <svg class="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            </svg>
            <span>Скачать {{ latest.apks.length > 1 ? apk.name : "APK" }} · {{ sizeMb(apk.size) }}</span>
          </a>
        </div>
      </section>

      <section v-if="older.length">
        <h2 class="mb-2 mt-0 text-base font-semibold text-neutral-600">Предыдущие версии</h2>
        <ul class="m-0 flex list-none flex-col gap-2 p-0">
          <li v-for="r in older" :key="r.id" class="rounded-xl border border-neutral-200 p-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="m-0 truncate font-semibold">{{ r.name }}</p>
                <p class="m-0 text-xs text-neutral-500">
                  {{ crmDate(r.publishedAt) }}<template v-if="r.prerelease"> · тестовая</template>
                </p>
              </div>
              <div class="flex shrink-0 flex-col items-end gap-1">
                <a v-for="apk in r.apks" :key="apk.id" :href="apk.url" rel="noopener"
                  class="rounded-lg border border-[#0d6a99]/30 px-3 py-1.5 text-sm font-semibold text-[#0d6a99] no-underline hover:bg-[#0d6a99]/5">
                  Скачать · {{ sizeMb(apk.size) }}
                </a>
              </div>
            </div>
            <p v-if="r.notes" class="mb-0 mt-2 line-clamp-3 whitespace-pre-line text-sm text-neutral-600">{{ r.notes }}</p>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
