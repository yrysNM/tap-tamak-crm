<script setup lang="ts">
import type { UiTableColumn } from "~/components/ui-table.vue";

const { logout } = useAuth();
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
const rows = ref<CrmMenuRow[]>([]);
const meta = ref<CrmListMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });

const drawerOpen = ref(false);
const selected = ref<CrmMenuRow | null>(null);

function openMenu(row: CrmMenuRow) {
  selected.value = row;
  drawerOpen.value = true;
}

const tableColumns: UiTableColumn<CrmMenuRow>[] = [
  { key: "date", label: "Дата", cellClass: "whitespace-nowrap font-medium text-neutral-900" },
  { key: "cook", label: "Повар" },
  {
    key: "dishes",
    label: "Блюда",
    cellClass: "max-w-[24rem] truncate",
    value: (row) => row.dishes.map((d) => d.name).join(", "),
  },
  { key: "count", label: "Кол-во", align: "right", value: (row) => row.dishes.length },
];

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
    const res = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/menus`, { query: buildQuery() });
    const payload = crmUnwrap(res) ?? {};
    const items = Array.isArray(payload.items) ? (payload.items as Record<string, unknown>[]) : [];
    rows.value = items.map((x) => toMenuRow(x, base.value));
    meta.value = crmMeta(payload.meta, filters.page, filters.limit);
  } catch (e) {
    error.value = crmError(e, "Не удалось загрузить меню.");
    rows.value = [];
    meta.value = { page: filters.page, limit: filters.limit, total: 0, totalPages: 1 };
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
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <label class="flex flex-col gap-1 text-xs text-neutral-600">
          ID повара
          <input v-model="filters.cookId" type="text" placeholder="cookId"
            class="h-10 rounded-lg border border-neutral-300 px-3 text-sm text-neutral-900 focus:border-primary focus:outline-none" />
        </label>
        <label class="flex flex-col gap-1 text-xs text-neutral-600">
          С (ГГГГ-ММ-ДД)
          <input v-model="filters.from" type="date"
            class="h-10 rounded-lg border border-neutral-300 px-3 text-sm text-neutral-900 focus:border-primary focus:outline-none" />
        </label>
        <label class="flex flex-col gap-1 text-xs text-neutral-600">
          По (ГГГГ-ММ-ДД)
          <input v-model="filters.to" type="date"
            class="h-10 rounded-lg border border-neutral-300 px-3 text-sm text-neutral-900 focus:border-primary focus:outline-none" />
        </label>
        <UiSelect v-model="filters.limit" label="На странице" class="w-32"
          :options="[10, 20, 50, 100].map((n) => ({ value: n, label: String(n) }))" />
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

    <UiTable :columns="tableColumns" :rows="rows" :loading="loading" :page="meta.page"
      :total-pages="meta.totalPages" :total="meta.total" :page-size="meta.limit" :row-key="(row) => row.id" clickable
      empty-text="По текущим фильтрам меню не найдены." @update:page="(nextPage) => (filters.page = nextPage)"
      @row-click="openMenu">
      <template #cell-cook="{ row }">
        <div class="leading-tight">
          <div>{{ row.cook.name }}</div>
          <div v-if="row.cook.phone" class="text-xs text-neutral-500">{{ row.cook.phone }}</div>
        </div>
      </template>
    </UiTable>

    <MenuDetailDrawer v-model:open="drawerOpen" :menu="selected" />
  </div>
</template>
