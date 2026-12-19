<script setup lang="ts">
import { formatOrderStatusLabel } from "~/constants/orderStatuses";

type PlatformStats = {
  totalUsers: number;
  totalCooks: number;
  approvedCooks: number;
  pendingVerifications: number;
  totalOrders: number;
  ordersToday: number;
  awaitingPaymentOrders: number;
  revenueTotal: number;
  revenueToday: number;
  /** Rate for new orders, from the API; past orders keep the rate stored on them. */
  commissionPercent?: number;
  commissionTotal: number;
  commissionToday: number;
  netPayoutTotal: number;
  netPayoutToday: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    totalAmount: number;
    commission: number;
    cookPayout: number;
    createdAt: string;
    cookName: string;
    customerName: string;
  }>;
};

type Submission = {
  id: string;
  tranid: string;
  receivedAt: string;
  payload: Record<string, string>;
};

type ListResponse = {
  items: Submission[];
  total: number;
};

const { user } = useAuth();
const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const loading = ref(true);
const error = ref("");
const stats = ref<PlatformStats | null>(null);
const leads = ref<Submission[]>([]);

function unwrapData<T>(raw: unknown): T | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.data && typeof obj.data === "object") return obj.data as T;
  return obj as T;
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "KZT",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function payloadPick(p: Record<string, string>, candidates: string[]): string {
  const entries = Object.entries(p);
  for (const want of candidates) {
    const w = want.toLowerCase();
    const hit = entries.find(([k]) => k.toLowerCase() === w);
    if (hit?.[1]?.trim()) return hit[1].trim();
  }
  return "";
}

function rowEmail(row: Submission) {
  return payloadPick(row.payload, ["email", "Email", "E-mail"]);
}

function rowName(row: Submission) {
  return payloadPick(row.payload, ["name", "Name", "ФИО", "Аты-жөні"]);
}

async function loadDashboard() {
  loading.value = true;
  error.value = "";
  try {
    const [statsRaw] = await Promise.all([
      fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/stats`),
      // $fetch<ListResponse>("/api/submissions", { query: { page: 1, limit: 5 } }),
    ]);
    stats.value = unwrapData<PlatformStats>(statsRaw);
    if (!stats.value) {
      throw new Error("Неверный ответ статистики");
    }
    // leads.value = leadsRaw?.items ?? [];
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Не удалось загрузить панель управления";
    stats.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void loadDashboard();
});

const statCards = computed(() => {
  const s = stats.value;
  if (!s) return [];
  return [
    { key: "users", label: "Клиенты", value: String(s.totalUsers), hint: "Зарегистрированные клиенты" },
    { key: "cooks", label: "Повара", value: String(s.totalCooks), hint: `${s.approvedCooks} верифицировано` },
    { key: "orders", label: "Заказы", value: String(s.totalOrders), hint: `${s.ordersToday} сегодня` },
    {
      key: "revenue",
      label: "Выручка (оплачено)",
      value: formatMoney(s.revenueTotal),
      hint: `${formatMoney(s.revenueToday)} сегодня`,
    },
    {
      key: "commission",
      label: s.commissionPercent != null ? `Комиссия платформы (${s.commissionPercent}%)` : "Комиссия платформы",
      value: formatMoney(s.commissionTotal),
      hint: `${formatMoney(s.commissionToday)} сегодня`,
    },
    {
      key: "netPayout",
      label: "К выплате поварам",
      value: formatMoney(s.netPayoutTotal),
      hint: `${formatMoney(s.netPayoutToday)} сегодня`,
    },
    {
      key: "awaitingPay",
      label: "Ожидает оплаты",
      value: String(s.awaitingPaymentOrders),
      hint: "Требует подтверждения оператором",
    },
    {
      key: "verification",
      label: "Верификации",
      value: String(s.pendingVerifications),
      hint: "На проверке",
    },
  ];
});
</script>

<template>
  <div class="min-h-screen rounded-t-3xl bg-white p-4 pb-12 font-sans text-neutral-900 sm:p-6 md:p-8">
    <header class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-900">Панель управления</h1>
        <p class="mt-1 text-sm text-neutral-500">
          Обзор платформы
          <span v-if="user?.firstName"> · {{ user.firstName }}</span>
          <span v-if="user?.role" class="text-neutral-400">({{ user.role }})</span>
        </p>
      </div>
      <button type="button"
        class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-[#6b8e23] transition hover:border-[#6b8e23]/40 hover:bg-[#6b8e23]/5"
        :disabled="loading" @click="loadDashboard">
        Обновить
      </button>
    </header>

    <div v-if="loading" class="text-neutral-500">Загрузка панели…</div>
    <div v-else-if="error" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {{ error }}
      <button type="button" class="ml-2 underline" @click="loadDashboard">
        Повторить
      </button>
    </div>

    <template v-else-if="stats">
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div v-for="card in statCards" :key="card.key"
          class="rounded-2xl border border-[#ece6d8] bg-gradient-to-b from-white to-[#fcfaf5] p-4 shadow-sm">
          <p class="text-xs font-medium uppercase tracking-wide text-neutral-500">
            {{ card.label }}
          </p>
          <p class="mt-1 text-2xl font-bold text-[#2f2f2f]">{{ card.value }}</p>
          <p class="mt-1 text-xs text-neutral-500">{{ card.hint }}</p>
        </div>
      </div>

      <section class="mt-8">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-semibold text-neutral-900">Последние заказы</h2>
          <NuxtLink to="/orders" class="text-sm font-medium text-[#6b8e23] no-underline hover:underline">
            Все заказы →
          </NuxtLink>
        </div>
        <div class="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th class="border-b border-neutral-200 px-4 py-3 text-right font-medium text-neutral-500">
                  №
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500">
                  Время
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500">
                  Заказ
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500">
                  Клиент
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500">
                  Повар
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500">
                  Статус
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-right font-medium text-neutral-500">
                  Итого
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-right font-medium text-neutral-500">
                  Комиссия
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-right font-medium text-neutral-500">
                  К выплате
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in stats.recentOrders" :key="row.id" class="border-b border-neutral-100 last:border-b-0">
                <td class="w-12 px-4 py-3 text-right align-top tabular-nums text-neutral-400">{{ i + 1 }}</td>
                <td class="whitespace-nowrap px-4 py-3 align-top text-neutral-600">
                  {{ formatDate(row.createdAt) }}
                </td>
                <td class="px-4 py-3 align-top font-mono text-xs"><NuxtLink :to="`/orders?order=${row.id}`">{{ row.orderNumber }}</NuxtLink></td>
                <td class="px-4 py-3 align-top">{{ row.customerName }}</td>
                <td class="px-4 py-3 align-top">{{ row.cookName }}</td>
                <td class="px-4 py-3 align-top">
                  <span class="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">
                    {{ formatOrderStatusLabel(row.status) }}
                  </span>
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-right align-top font-medium">
                  {{ formatMoney(row.totalAmount) }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-right align-top text-neutral-600">
                  {{ formatMoney(row.commission) }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-right align-top text-neutral-600">
                  {{ formatMoney(row.cookPayout) }}
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="!stats.recentOrders.length" class="m-0 px-4 py-6 text-center text-neutral-500">
            Заказов пока нет.
          </p>
        </div>
      </section>

      <section v-if="leads.length" class="mt-8">
        <h2 class="mb-3 text-lg font-semibold text-neutral-900">Последние заявки</h2>
        <div class="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th class="border-b border-neutral-200 px-4 py-3 text-right font-medium text-neutral-500">
                  №
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500">
                  Получено
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500">
                  Имя
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500">
                  Email
                </th>
                <th class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in leads" :key="row.id" class="border-b border-neutral-100 last:border-b-0">
                <td class="w-12 px-4 py-3 text-right align-top tabular-nums text-neutral-400">{{ i + 1 }}</td>
                <td class="px-4 py-3 align-top">{{ formatDate(row.receivedAt) }}</td>
                <td class="px-4 py-3 align-top">{{ rowName(row) || "—" }}</td>
                <td class="max-w-[12rem] truncate px-4 py-3 align-top text-xs">
                  {{ rowEmail(row) || "—" }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 align-top">
                  <NuxtLink :to="`/submissions/${row.id}`" class="text-[#6b8e23] no-underline hover:underline">
                    Подробнее
                  </NuxtLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div class="mt-6 flex flex-wrap gap-3">
        <NuxtLink to="/verification"
          class="rounded-xl border border-[#ece6d8] bg-white px-4 py-2 text-sm font-medium text-[#6b8e23] no-underline shadow-sm hover:bg-[#6b8e23]/5">
          Верификация поваров
          <span v-if="stats.pendingVerifications > 0" class="ml-1 text-neutral-500">
            ({{ stats.pendingVerifications }})
          </span>
        </NuxtLink>
        <NuxtLink to="/orders"
          class="rounded-xl border border-[#ece6d8] bg-white px-4 py-2 text-sm font-medium text-[#6b8e23] no-underline shadow-sm hover:bg-[#6b8e23]/5">
          Управление заказами
        </NuxtLink>
      </div>
    </template>
  </div>
</template>
