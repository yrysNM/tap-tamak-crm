<script setup lang="ts">
import type { UiTableColumn } from "~/components/ui-table.vue";

type Menu = {
  id: string;
  cookId: string;
  title: string;
  fromLabel: string;
  toLabel: string;
  dishesCountLabel: string;
};

type ListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type MenusResponse = {
  items: Menu[];
  meta: ListMeta;
};

const { user, logout } = useAuth();
const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const filters = reactive({
  page: 1,
  limit: 20,
  cookId: "",
  from: "",
  to: "",
});

const loading = ref(true);
const error = ref("");
const data = ref<MenusResponse>({
  items: [],
  meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
});

const tableColumns: UiTableColumn<Menu>[] = [
  { key: "title", label: "Меню", cellClass: "font-medium text-neutral-900" },
  {
    key: "cookId",
    label: "ID повара",
    cellClass: "font-mono text-xs text-neutral-500 max-w-[10rem] truncate",
  },
  { key: "fromLabel", label: "С", cellClass: "whitespace-nowrap text-xs" },
  { key: "toLabel", label: "По", cellClass: "whitespace-nowrap text-xs" },
  { key: "dishesCountLabel", label: "Блюда", align: "right", cellClass: "whitespace-nowrap" },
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

function formatDateLabel(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return "—";
  const raw = value.trim();
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleDateString("ru-RU", { dateStyle: "medium" });
}

function normalizeMenu(item: Record<string, unknown>): Menu {
  const id = String(item.id ?? item.menuId ?? "");
  const cookId = String(item.cookId ?? item.cook_id ?? "—");
  const title = String(item.title ?? item.name ?? "—");
  const dishesCountRaw =
    item.dishesCount ?? item.totalDishes ?? (Array.isArray(item.dishes) ? item.dishes.length : null);
  const dishesCountLabel =
    typeof dishesCountRaw === "number" && Number.isFinite(dishesCountRaw)
      ? String(dishesCountRaw)
      : "—";

  return {
    id: id || `${cookId}:${title}`,
    cookId,
    title,
    fromLabel: formatDateLabel(item.from ?? item.startDate ?? item.startAt),
    toLabel: formatDateLabel(item.to ?? item.endDate ?? item.endAt),
    dishesCountLabel,
  };
}

function normalizeListMeta(rawMeta: unknown): ListMeta {
  if (!rawMeta || typeof rawMeta !== "object") {
    return { page: filters.page, limit: filters.limit, total: 0, totalPages: 1 };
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
    ...(filters.from.trim() ? { from: filters.from.trim() } : {}),
    ...(filters.to.trim() ? { to: filters.to.trim() } : {}),
  };
}

async function loadMenus() {
  loading.value = true;
  error.value = "";
  try {
    const url = `${base.value}/api/v1/crm/menus`;
    const res = await fetchWithAuthRetry<unknown>(url, { method: "GET", query: buildQuery() });
    const payload = unwrapData<Record<string, unknown>>(res) ?? {};
    const itemsRaw = Array.isArray(payload.items) ? payload.items : [];
    data.value = {
      items: itemsRaw
        .filter((row): row is Record<string, unknown> => row !== null && typeof row === "object")
        .map((row) => normalizeMenu(row)),
      meta: normalizeListMeta(payload.meta),
    };
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Не удалось загрузить меню.";
    data.value = { items: [], meta: { page: filters.page, limit: filters.limit, total: 0, totalPages: 1 } };
  } finally {
    loading.value = false;
  }
}

function applyFilters() {
  filters.page = 1;
  loadMenus();
}

function resetFilters() {
  filters.cookId = "";
  filters.from = "";
  filters.to = "";
  filters.limit = 20;
  filters.page = 1;
  loadMenus();
}

watch(
  () => filters.page,
  () => {
    loadMenus();
  },
);

onMounted(() => {
  loadMenus();
});
</script>

<template>
  <div
    class="rounded-t-3xl min-h-[calc(100vh-3.25rem)] bg-white px-4 py-6 pb-12 font-sans text-neutral-900 sm:px-6 md:px-8">
    <header class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-900">Меню</h1>
        <!-- <p class="mt-1 text-sm text-neutral-500">
          Вход выполнен как
          {{ user?.firstName ?? "…" }}
          <span v-if="user?.role" class="text-neutral-400">({{ user.role }})</span>
        </p> -->
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button"
          class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
          :disabled="loading" @click="loadMenus">
          Обновить
        </button>
        <button type="button"
          class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
          @click="logout">
          Выйти
        </button>
      </div>
    </header>

    <section class="mb-5 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <h2 class="mb-3 text-sm font-semibold text-neutral-800">Фильтры</h2>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label class="flex flex-col gap-1 text-xs text-neutral-600">
          ID повара
          <input v-model="filters.cookId" type="text" placeholder="cookId"
            class="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-primary focus:outline-none" />
        </label>
        <label class="flex flex-col gap-1 text-xs text-neutral-600">
          С (ГГГГ-ММ-ДД)
          <input v-model="filters.from" type="date"
            class="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-primary focus:outline-none" />
        </label>
        <label class="flex flex-col gap-1 text-xs text-neutral-600">
          По (ГГГГ-ММ-ДД)
          <input v-model="filters.to" type="date"
            class="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-primary focus:outline-none" />
        </label>
        <label class="flex flex-col gap-1 text-xs text-neutral-600">
          Лимит
          <select v-model.number="filters.limit"
            class="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-primary focus:outline-none">
            <option :value="10">10</option>
            <option :value="20">20</option>
            <option :value="50">50</option>
            <option :value="100">100</option>
          </select>
        </label>
        <div class="flex items-end gap-2">
          <button type="button"
            class="cursor-pointer rounded-lg border border-primary bg-primary px-3 py-2 text-sm font-medium text-white transition hover:bg-primary/90"
            :disabled="loading" @click="applyFilters">
            Применить
          </button>
          <button type="button"
            class="cursor-pointer rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-700 transition hover:bg-neutral-50"
            :disabled="loading" @click="resetFilters">
            Сбросить
          </button>
        </div>
      </div>
    </section>

    <p v-if="error" class="mb-4 text-sm text-red-600">
      {{ error }}
    </p>

    <UiTable :columns="tableColumns" :rows="data.items" :loading="loading" :page="data.meta.page"
      :total-pages="data.meta.totalPages" :total="data.meta.total" :row-key="(row) => row.id"
      empty-text="По текущим фильтрам меню не найдены." @update:page="(nextPage) => (filters.page = nextPage)" />
  </div>
</template>
