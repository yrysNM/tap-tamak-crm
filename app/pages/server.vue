<script setup lang="ts">
const POLL_MS = 30_000;
const BLUE = "#0d6a99";
const ORANGE = "#f47230";

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const range = ref<ServerMetricRange>("1h");
const rangeOptions = [
  { value: "1h", label: "1 час" },
  { value: "24h", label: "24 часа" },
  { value: "7d", label: "7 дней" },
];

const data = ref<ServerMetrics | null>(null);
const loading = ref(true);
const error = ref("");
let lastRequest = 0;

async function load(background = false) {
  const request = ++lastRequest;
  if (!background) loading.value = true;
  try {
    const raw = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/server-metrics`, {
      query: { range: range.value },
      timeout: 15_000,
    });
    if (request !== lastRequest) return;
    data.value = crmUnwrap<ServerMetrics>(raw);
    error.value = "";
  } catch (e) {
    if (request !== lastRequest) return;
    // No status means the API did not answer at all.
    const answered = Boolean((e as { statusCode?: number } | null)?.statusCode);
    error.value = answered ? crmError(e, "Не удалось загрузить данные.") : "Сервер не отвечает.";
  } finally {
    if (request === lastRequest) loading.value = false;
  }
}

let timer = 0;
const onVisible = () => document.visibilityState === "visible" && void load(true);
onMounted(() => {
  void load();
  timer = window.setInterval(onVisible, POLL_MS);
  document.addEventListener("visibilitychange", onVisible);
});
onBeforeUnmount(() => {
  window.clearInterval(timer);
  document.removeEventListener("visibilitychange", onVisible);
});

const percent = (v: number) => `${serverNumber(v)}%`;
const perMinute = (v: number) => serverNumber(v);
const ms = (v: number) => (v >= 1000 ? `${serverNumber(v / 1000)} с` : `${Math.round(v)} мс`);
const count = (v: number) => serverNumber(v);

const meters = computed(() => {
  const c = data.value?.current;
  if (!c) return [];
  const m = c.memory;
  const of = (used: number, total: number) => `${serverBytes(used)} из ${serverBytes(total)}`;
  return [
    {
      key: "cpu" as const,
      label: "Процессор",
      value: c.cpu?.usedPercent ?? null,
      hint: c.cpu
        ? `Ядер: ${c.cpuCount}` + (c.cpu.stealPercent >= 1 ? ` · хостинг забрал ${percent(c.cpu.stealPercent)}` : "")
        : "Первый замер через 10 секунд",
    },
    {
      key: "mem" as const,
      label: "Оперативная память",
      value: m ? serverPercent(m.memUsed, m.memTotal) : null,
      hint: m ? of(m.memUsed, m.memTotal) : "Нет данных",
    },
    {
      key: "swap" as const,
      label: "Файл подкачки (swap)",
      value: m ? serverPercent(m.swapUsed, m.swapTotal) : null,
      hint: m?.swapTotal ? of(m.swapUsed, m.swapTotal) : "Не настроен",
    },
    {
      key: "disk" as const,
      label: "Диск",
      value: c.disk ? serverPercent(c.disk.used, c.disk.total) : null,
      hint: c.disk ? of(c.disk.used, c.disk.total) : "Нет данных",
    },
  ].map((x) => ({ ...x, level: serverLevel(x.key, x.value) }));
});

const problems = computed(() => meters.value.filter((m) => m.level !== "ok"));
const status = computed(() => {
  if (!problems.value.length) return { type: "success" as const, text: "Сервер работает нормально" };
  const critical = problems.value.some((p) => p.level === "critical");
  const list = problems.value.map((p) => `${p.label.toLowerCase()} ${Math.round(p.value!)}%`).join(", ");
  return {
    type: critical ? ("error" as const) : ("warning" as const),
    text: `${critical ? "Критическая" : "Высокая"} нагрузка: ${list}`,
  };
});

const facts = computed(() => {
  const c = data.value?.current;
  if (!c) return [];
  return [
    {
      label: "Средняя нагрузка (load)",
      value: c.loadAverage ? c.loadAverage.map(serverNumber).join(" / ") : "—",
      hint: `За 1, 5 и 15 минут. Норма: до ${c.cpuCount}`,
    },
    {
      label: "База данных",
      value: ms(c.database.pingMs),
      hint: `${serverBytes(c.database.sizeBytes)} · подключений ${c.database.connections} из ${c.database.maxConnections}`,
    },
    {
      label: "Сервер работает",
      value: serverUptime(c.hostUptimeSeconds),
      hint: "Без перезагрузки",
    },
    {
      label: "API работает",
      value: serverUptime(c.apiUptimeSeconds),
      hint: `С последнего обновления · память ${serverBytes(c.apiMemoryBytes)}`,
    },
  ];
});

const chartProps = computed(() => {
  const h = data.value!.history;
  return { points: h.points, from: h.from, to: h.to, bucketSeconds: h.bucketSeconds };
});

const tableRows = computed(() => [...(data.value?.history.points ?? [])].reverse());
const cell = (v: number | null, format: (n: number) => string) => (v == null ? "—" : format(v));
const checkedAt = computed(() =>
  data.value ? new Date(data.value.current.checkedAt).toLocaleTimeString("ru-RU") : "",
);
</script>

<template>
  <div class="px-4 py-5 sm:px-6 md:px-8">
    <header class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="m-0 text-xl font-semibold sm:text-2xl">Сервер</h1>
        <p v-if="checkedAt" class="m-0 mt-1 text-xs text-neutral-500">
          Обновлено в {{ checkedAt }}, обновляется каждые 30 секунд
        </p>
      </div>
      <a-button :loading="loading" @click="load()">Обновить</a-button>
    </header>

    <a-alert v-if="error" type="error" show-icon class="mb-4"
      :message="data ? `${error} Показаны данные на ${checkedAt}.` : error" />
    <a-alert v-else-if="data" :type="status.type" :message="status.text" show-icon class="mb-4" />

    <div v-if="!data && loading" class="flex justify-center py-12"><a-spin /></div>

    <template v-else-if="data">
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div v-for="m in meters" :key="m.key" class="rounded-2xl border border-[#ece6d8] bg-white p-4 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm text-neutral-600">{{ m.label }}</span>
            <span v-if="m.value != null" class="flex items-center gap-1.5 text-xs text-neutral-600">
              <span class="size-2 rounded-full" :style="{ background: SERVER_LEVELS[m.level].color }" />
              {{ SERVER_LEVELS[m.level].label }}
            </span>
          </div>
          <p class="m-0 mt-1 text-2xl font-semibold text-neutral-900">
            {{ m.value == null ? "—" : `${Math.round(m.value)}%` }}
          </p>
          <div class="mt-2 h-2 overflow-hidden rounded-full" :style="{ background: SERVER_LEVELS[m.level].track }">
            <div class="h-full rounded-full transition-[width]"
              :style="{ width: `${m.value ?? 0}%`, background: SERVER_LEVELS[m.level].color }" />
          </div>
          <p class="m-0 mt-2 text-xs text-neutral-500">{{ m.hint }}</p>
        </div>
      </div>

      <div class="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div v-for="f in facts" :key="f.label" class="rounded-2xl border border-[#ece6d8] bg-white p-4 shadow-sm">
          <p class="m-0 text-sm text-neutral-600">{{ f.label }}</p>
          <p class="m-0 mt-1 text-lg font-semibold text-neutral-900">{{ f.value }}</p>
          <p class="m-0 mt-1 text-xs text-neutral-500">{{ f.hint }}</p>
        </div>
      </div>

      <div class="mb-3 mt-6 flex flex-wrap items-center gap-3">
        <a-segmented v-model:value="range" :options="rangeOptions" @change="load()" />
        <span class="text-xs text-neutral-500">Разрыв на графике значит, что API не работал</span>
      </div>

      <div class="grid gap-3 transition-opacity xl:grid-cols-2" :class="{ 'opacity-60': loading }">
        <ServerMetricChart v-bind="chartProps" title="Процессор" peak-key="cpuMax" :max="100" :format="percent" :series="[
          { key: 'cpu', label: 'Занято', color: BLUE },
          { key: 'steal', label: 'Забрал хостинг', color: ORANGE },
        ]" />
        <ServerMetricChart v-bind="chartProps" title="Память" peak-key="memMax" :max="100" :format="percent" :series="[
          { key: 'mem', label: 'Оперативная', color: BLUE },
          { key: 'swap', label: 'Swap', color: ORANGE },
        ]" />
        <ServerMetricChart v-bind="chartProps" title="Запросы к API в минуту" peak-key="requestsMax" :min-top="4" :format="perMinute"
          :series="[{ key: 'requestsPerMinute', label: 'запросов в минуту', color: BLUE }]" />
        <ServerMetricChart v-bind="chartProps" title="Время ответа API" :min-top="100" :format="ms"
          hint="95% запросов быстрее этого значения"
          :series="[{ key: 'p95Ms', label: 'время ответа', color: BLUE }]" />
        <ServerMetricChart v-bind="chartProps" class="xl:col-span-2" title="Ошибки сервера (5xx)" kind="bar" :min-top="4"
          :format="count" zero-text="Ошибок не было" :series="[{ key: 'errors', label: 'ошибок', color: BLUE }]" />
      </div>

      <details class="mt-4 rounded-2xl border border-[#ece6d8] bg-white p-4 shadow-sm">
        <summary class="cursor-pointer text-sm font-medium text-[#0d6a99]">Показать таблицей</summary>
        <div class="mt-3 max-h-96 overflow-auto">
          <table class="w-full border-collapse whitespace-nowrap text-right text-sm tabular-nums">
            <thead class="sticky top-0 bg-white text-neutral-500">
              <tr class="[&>th]:border-b [&>th]:border-neutral-200 [&>th]:px-3 [&>th]:py-2 [&>th]:font-medium">
                <th class="text-left">Время</th>
                <th>Процессор</th>
                <th>Забрал хостинг</th>
                <th>Память</th>
                <th>Swap</th>
                <th>Запросов/мин</th>
                <th>Время ответа</th>
                <th>Ошибки</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in tableRows" :key="p.t" class="border-b border-neutral-100 [&>td]:px-3 [&>td]:py-1.5">
                <td class="text-left">{{ crmDate(new Date(p.t * 1000)) }}</td>
                <td>{{ cell(p.cpu, percent) }}</td>
                <td>{{ cell(p.steal, percent) }}</td>
                <td>{{ cell(p.mem, percent) }}</td>
                <td>{{ cell(p.swap, percent) }}</td>
                <td>{{ perMinute(p.requestsPerMinute) }}</td>
                <td>{{ cell(p.p95Ms, ms) }}</td>
                <td>{{ p.errors }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </template>
  </div>
</template>
