<script setup lang="ts">
import type { UiTableColumn } from "~/components/ui-table.vue";

type Dish = {
  id: string;
  name: string;
  cookId: string;
  preparationType: string;
  priceLabel: string;
  isAvailable: boolean | null;
};

type ListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type DishesResponse = {
  items: Dish[];
  meta: ListMeta;
};

const { user, logout } = useAuth();
const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const filters = reactive({
  page: 1,
  limit: 20,
  cookId: "",
  preparationType: "",
  name: "",
});

const loading = ref(true);
const error = ref("");
const data = ref<DishesResponse>({
  items: [],
  meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
});

const tableColumns: UiTableColumn<Dish>[] = [
  { key: "name", label: "Блюдо", cellClass: "font-medium text-neutral-900" },
  {
    key: "cookId",
    label: "ID повара",
    cellClass: "font-mono text-xs text-neutral-500 max-w-[10rem] truncate",
  },
  { key: "preparationType", label: "Приготовление", cellClass: "text-xs" },
  {
    key: "priceLabel",
    label: "Цена",
    align: "right",
    cellClass: "whitespace-nowrap",
  },
  { key: "isAvailable", label: "Статус", cellClass: "whitespace-nowrap" },
];

function unwrapData<T extends Record<string, unknown>>(raw: unknown): T | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.data && typeof obj.data === "object") return obj.data as T;
  return obj as T;
}

function toNumber(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toPriceLabel(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string" && value.trim()) return value.trim();
  return "—";
}

function normalizeDish(item: Record<string, unknown>): Dish {
  const id = String(item.id ?? item.dishId ?? "");
  const name = String(item.name ?? item.title ?? "—");
  const cookId = String(item.cookId ?? item.cook_id ?? "—");
  const preparationType = String(
    item.preparationType ?? item.preparation_type ?? "—",
  );
  const isAvailableRaw = item.isAvailable ?? item.available ?? item.is_active;
  const isAvailable =
    typeof isAvailableRaw === "boolean"
      ? isAvailableRaw
      : isAvailableRaw == null
        ? null
        : Boolean(isAvailableRaw);

  return {
    id: id || `${cookId}:${name}`,
    name,
    cookId,
    preparationType,
    priceLabel: toPriceLabel(item.price ?? item.priceLabel ?? item.cost),
    isAvailable,
  };
}

function normalizeListMeta(rawMeta: unknown): ListMeta {
  if (!rawMeta || typeof rawMeta !== "object") {
    return {
      page: filters.page,
      limit: filters.limit,
      total: 0,
      totalPages: 1,
    };
  }
  const meta = rawMeta as Record<string, unknown>;
  return {
    page: toNumber(meta.page, filters.page),
    limit: toNumber(meta.limit, filters.limit),
    total: toNumber(meta.total, 0),
    totalPages: Math.max(1, toNumber(meta.totalPages, 1)),
  };
}

function buildQuery() {
  return {
    page: filters.page,
    limit: filters.limit,
    ...(filters.cookId.trim() ? { cookId: filters.cookId.trim() } : {}),
    ...(filters.preparationType
      ? { preparationType: filters.preparationType }
      : {}),
    ...(filters.name.trim() ? { name: filters.name.trim() } : {}),
  };
}

async function loadDishes() {
  loading.value = true;
  error.value = "";
  try {
    const url = `${base.value}/api/v1/crm/dishes`;
    const res = await fetchWithAuthRetry<unknown>(url, {
      method: "GET",
      query: buildQuery(),
    });
    const payload = unwrapData<Record<string, unknown>>(res) ?? {};
    const itemsRaw = Array.isArray(payload.items) ? payload.items : [];
    data.value = {
      items: itemsRaw
        .filter(
          (row): row is Record<string, unknown> =>
            row !== null && typeof row === "object",
        )
        .map((row) => normalizeDish(row)),
      meta: normalizeListMeta(payload.meta),
    };
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Не удалось загрузить блюда.";
    data.value = {
      items: [],
      meta: {
        page: filters.page,
        limit: filters.limit,
        total: 0,
        totalPages: 1,
      },
    };
  } finally {
    loading.value = false;
  }
}

function applyFilters() {
  filters.page = 1;
  loadDishes();
}

function resetFilters() {
  filters.cookId = "";
  filters.preparationType = "";
  filters.name = "";
  filters.limit = 20;
  filters.page = 1;
  loadDishes();
}

watch(
  () => filters.page,
  () => {
    loadDishes();
  },
);

onMounted(() => {
  loadDishes();
});
</script>

<template>
  <div
    class="rounded-t-3xl min-h-[calc(100vh-3.25rem)] bg-white px-4 py-6 pb-12 font-sans text-neutral-900 sm:px-6 md:px-8">
    <header class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-900">Блюда</h1>
        <!-- <p class="mt-1 text-sm text-neutral-500">
          Вход выполнен как
          {{ user?.firstName ?? "…" }}
          <span v-if="user?.role" class="text-neutral-400">({{ user.role }})</span>
        </p> -->
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button"
          class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
          :disabled="loading" @click="loadDishes">
          Обновить
        </button>
        <button type="button"
          class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
          @click="logout">
          Выйти
        </button>
      </div>
    </header>

    <p v-if="error" class="mb-4 text-sm text-red-600">
      {{ error }}
    </p>

    <UiTable :columns="tableColumns" :rows="data.items" :loading="loading" :page="data.meta.page"
      :total-pages="data.meta.totalPages" :total="data.meta.total" :page-size="data.meta.limit" :row-key="(row) => row.id"
      empty-text="По текущим фильтрам блюда не найдены." @update:page="(nextPage) => (filters.page = nextPage)">
      <template #cell-isAvailable="{ value }">
        <span class="inline-flex rounded-full border px-2 py-0.5 text-xs font-medium" :class="value === true
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : value === false
            ? 'border-red-200 bg-red-50 text-red-700'
            : 'border-neutral-200 bg-neutral-50 text-neutral-600'
          ">
          {{
            value === true
              ? "Доступно"
              : value === false
                ? "Недоступно"
                : "Неизвестно"
          }}
        </span>
      </template>
    </UiTable>
  </div>
</template>
