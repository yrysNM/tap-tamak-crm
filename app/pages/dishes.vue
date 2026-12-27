<script setup lang="ts">
import type { UiTableColumn } from "~/components/ui-table.vue";

const { logout } = useAuth();
const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const page = ref(1);
const limit = 20;

const loading = ref(true);
const error = ref("");
const rows = ref<CrmDishRow[]>([]);
const meta = ref<CrmListMeta>({ page: 1, limit, total: 0, totalPages: 1 });

const drawerOpen = ref(false);
const selected = ref<CrmDishRow | null>(null);

function openDish(row: CrmDishRow) {
  selected.value = row;
  drawerOpen.value = true;
}

const tableColumns: UiTableColumn<CrmDishRow>[] = [
  { key: "name", label: "Блюдо", cellClass: "font-medium text-neutral-900" },
  { key: "cook", label: "Повар" },
  {
    key: "preparationType",
    label: "Приготовление",
    cellClass: "text-xs",
    value: (row) => crmPreparationLabel(row.preparationType),
  },
  { key: "price", label: "Цена", align: "right", cellClass: "whitespace-nowrap" },
  { key: "isAvailable", label: "Статус", cellClass: "whitespace-nowrap" },
];

async function loadDishes() {
  loading.value = true;
  error.value = "";
  try {
    const res = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/dishes`, {
      query: { page: page.value, limit },
    });
    const payload = crmUnwrap(res) ?? {};
    const items = Array.isArray(payload.items) ? (payload.items as Record<string, unknown>[]) : [];
    rows.value = items.map((x) => toDishRow(x, base.value));
    meta.value = crmMeta(payload.meta, page.value, limit);
  } catch (e) {
    error.value = crmError(e, "Не удалось загрузить блюда.");
    rows.value = [];
    meta.value = { page: page.value, limit, total: 0, totalPages: 1 };
  } finally {
    loading.value = false;
  }
}

watch(page, () => void loadDishes());

onMounted(() => void loadDishes());
</script>

<template>
  <div
    class="rounded-t-3xl min-h-[calc(100vh-3.25rem)] bg-white px-4 py-6 pb-12 font-sans text-neutral-900 sm:px-6 md:px-8">
    <header class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-900">Блюда</h1>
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

    <UiTable :columns="tableColumns" :rows="rows" :loading="loading" :page="meta.page"
      :total-pages="meta.totalPages" :total="meta.total" :page-size="meta.limit" :row-key="(row) => row.id" clickable
      empty-text="Блюда не найдены." @update:page="(nextPage) => (page = nextPage)" @row-click="openDish">
      <template #cell-cook="{ row }">
        <div class="leading-tight">
          <div>{{ row.cook.name }}</div>
          <div v-if="row.cook.phone" class="text-xs text-neutral-500">{{ row.cook.phone }}</div>
        </div>
      </template>
      <template #cell-isAvailable="{ row }">
        <DishAvailabilityTag :available="row.isAvailable" />
      </template>
    </UiTable>

    <DishDetailDrawer v-model:open="drawerOpen" :dish="selected" />
  </div>
</template>
