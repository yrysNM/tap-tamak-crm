<script setup lang="ts">
const BLUE = "#0d6a99";
const ORANGE = "#f47230";

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const range = ref<SiteRange>("7d");
const rangeOptions = [
  { value: "today", label: "Сегодня" },
  { value: "7d", label: "7 дней" },
  { value: "30d", label: "30 дней" },
  { value: "90d", label: "90 дней" },
];

const data = ref<SiteAnalytics | null>(null);
const loading = ref(true);
const error = ref("");
let lastRequest = 0;

async function load() {
  const request = ++lastRequest;
  loading.value = true;
  try {
    const raw = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/site-analytics`, {
      query: { range: range.value },
      timeout: 15_000,
    });
    if (request !== lastRequest) return;
    data.value = crmUnwrap<SiteAnalytics>(raw);
    error.value = "";
  } catch (e) {
    if (request !== lastRequest) return;
    error.value = crmError(e, "Не удалось загрузить данные.");
  } finally {
    if (request === lastRequest) loading.value = false;
  }
}
onMounted(load);

const number = (v: number) => Math.round(v).toLocaleString("ru-RU");
const people = (n: number) => `${number(n)} ${crmPlural(n, ["человек", "человека", "человек"])}`;
const presses = (n: number) => `${number(n)} ${crmPlural(n, ["нажатие", "нажатия", "нажатий"])}`;

const tiles = computed(() => {
  const t = data.value?.totals;
  if (!t) return [];
  return [
    { label: "Посетители", value: number(t.visitors), hint: "Сколько разных людей зашло" },
    { label: "Просмотры страниц", value: number(t.views), hint: "Один человек может открыть несколько" },
    {
      label: "Нажали кнопку",
      value: number(t.clickers),
      hint: t.visitors ? `${Math.round((t.clickers / t.visitors) * 100)}% посетителей` : "Посетителей ещё не было",
    },
    { label: "Всего нажатий", value: number(t.clicks), hint: "Все кнопки вместе" },
  ];
});

/** Every button, also the ones nobody pressed. */
const buttons = computed(() => {
  const rows = data.value?.buttons ?? [];
  const list = Object.entries(SITE_BUTTONS).map(([key, label]) => {
    const total = rows.find((r) => r.button === key && r.place === null);
    const places = rows.filter((r) => r.button === key && r.place !== null);
    return {
      key,
      label,
      clicks: total?.clicks ?? 0,
      visitors: total?.visitors ?? 0,
      places: places.map((p) => `${SITE_PLACES[p.place!] ?? p.place} ${number(p.clicks)}`).join(" · "),
    };
  });
  return list.sort((a, b) => b.clicks - a.clicks);
});
const mostClicks = computed(() => Math.max(1, ...buttons.value.map((b) => b.clicks)));

const chartProps = computed(() => {
  const { points, from, to, bucketSeconds } = data.value!;
  return { points, from, to, bucketSeconds };
});
const hourly = computed(() => data.value!.bucketSeconds < 86400);
const tableRows = computed(() => [...(data.value?.points ?? [])].reverse());
const rowTime = (t: number) =>
  new Date(t * 1000).toLocaleString("ru-RU", {
    timeZone: "Asia/Almaty",
    ...(hourly.value ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit", year: "numeric" }),
  });
</script>

<template>
  <div class="px-4 py-5 sm:px-6 md:px-8">
    <header class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="m-0 text-xl font-semibold sm:text-2xl">Аналитика сайта</h1>
        <a href="https://taptamak.duckdns.org" target="_blank" rel="noopener"
          class="text-xs text-neutral-500">taptamak.duckdns.org</a>
      </div>
      <a-button :loading="loading" @click="load()">Обновить</a-button>
    </header>

    <a-segmented v-model:value="range" :options="rangeOptions" class="mb-4" @change="load()" />

    <a-alert v-if="error" type="error" show-icon class="mb-4" :message="error" />

    <div v-if="!data && loading" class="flex justify-center py-12"><a-spin /></div>

    <div v-else-if="data" class="grid gap-3 transition-opacity" :class="{ 'opacity-60': loading }">
      <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div v-for="t in tiles" :key="t.label" class="rounded-2xl border border-[#ece6d8] bg-white p-4 shadow-sm">
          <p class="m-0 text-sm text-neutral-600">{{ t.label }}</p>
          <p class="m-0 mt-1 text-2xl font-semibold text-neutral-900">{{ t.value }}</p>
          <p class="m-0 mt-1 text-xs text-neutral-500">{{ t.hint }}</p>
        </div>
      </div>

      <ServerMetricChart v-bind="chartProps" :title="hourly ? 'Посетители по часам' : 'Посетители по дням'"
        :min-top="4" :format="number" zero-text="Посетителей пока нет" :series="[
          { key: 'visitors', label: 'Посетители', color: BLUE },
          { key: 'clickers', label: 'Нажали кнопку', color: ORANGE },
        ]" />

      <section class="rounded-2xl border border-[#ece6d8] bg-white p-4 shadow-sm">
        <h2 class="m-0 text-base font-semibold text-neutral-900">Кнопки</h2>
        <ul class="m-0 mt-3 grid list-none gap-4 p-0">
          <li v-for="b in buttons" :key="b.key">
            <div class="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span class="text-neutral-900">{{ b.label }}</span>
              <span class="text-neutral-600">
                <b class="text-neutral-900">{{ presses(b.clicks) }}</b><template v-if="b.clicks"> · {{ people(b.visitors)
                  }}</template>
              </span>
            </div>
            <div v-if="b.clicks" class="mt-1.5 h-2 min-w-1 rounded-r"
              :style="{ width: `${(b.clicks / mostClicks) * 100}%`, background: BLUE }" />
            <p v-if="b.places" class="m-0 mt-1 text-xs text-neutral-500">Где нажимали: {{ b.places }}</p>
          </li>
        </ul>
      </section>

      <div class="grid items-start gap-3 md:grid-cols-2">
        <section class="rounded-2xl border border-[#ece6d8] bg-white p-4 shadow-sm">
          <h2 class="m-0 text-base font-semibold text-neutral-900">Откуда пришли</h2>
          <p v-if="!data.sources.length" class="m-0 mt-3 text-sm text-neutral-500">Данных пока нет</p>
          <ul class="m-0 mt-2 list-none p-0 text-sm">
            <li v-for="s in data.sources" :key="s.source"
              class="flex justify-between gap-3 border-0 border-b border-solid border-neutral-100 py-2 last:border-b-0">
              <span class="min-w-0 break-words" :title="s.source">{{ siteSource(s.source) }}</span>
              <span class="shrink-0 text-neutral-600">{{ people(s.visitors) }}</span>
            </li>
          </ul>
        </section>
        <section class="rounded-2xl border border-[#ece6d8] bg-white p-4 shadow-sm">
          <h2 class="m-0 text-base font-semibold text-neutral-900">Страницы</h2>
          <p v-if="!data.pages.length" class="m-0 mt-3 text-sm text-neutral-500">Данных пока нет</p>
          <ul class="m-0 mt-2 list-none p-0 text-sm">
            <li v-for="p in data.pages" :key="p.page + p.lang"
              class="flex justify-between gap-3 border-0 border-b border-solid border-neutral-100 py-2 last:border-b-0">
              <span>{{ sitePage(p.page, p.lang) }}</span>
              <span class="shrink-0 text-neutral-600">{{ people(p.visitors) }}</span>
            </li>
          </ul>
        </section>
      </div>

      <details class="rounded-2xl border border-[#ece6d8] bg-white p-4 shadow-sm">
        <summary class="cursor-pointer text-sm font-medium text-[#0d6a99]">Показать таблицей</summary>
        <div class="mt-3 max-h-96 overflow-auto">
          <table class="w-full border-collapse whitespace-nowrap text-right text-sm tabular-nums">
            <thead class="sticky top-0 bg-white text-neutral-500">
              <tr class="[&>th]:border-b [&>th]:border-neutral-200 [&>th]:px-3 [&>th]:py-2 [&>th]:font-medium">
                <th class="text-left">{{ hourly ? "Час" : "День" }}</th>
                <th>Посетители</th>
                <th>Просмотры</th>
                <th>Нажали кнопку</th>
                <th>Нажатий</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in tableRows" :key="p.t" class="border-b border-neutral-100 [&>td]:px-3 [&>td]:py-1.5">
                <td class="text-left">{{ rowTime(p.t) }}</td>
                <td>{{ number(p.visitors) }}</td>
                <td>{{ number(p.views) }}</td>
                <td>{{ number(p.clickers) }}</td>
                <td>{{ number(p.clicks) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      <p class="m-0 text-xs text-neutral-500">
        Один человек считается по браузеру: телефон и компьютер дают двух посетителей. Роботы поисковиков не учитываются.
      </p>
    </div>
  </div>
</template>
