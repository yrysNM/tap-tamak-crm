<script setup lang="ts">
import type { UiTableColumn } from "~/components/ui-table.vue";
import type { CrmUserRow } from "~/components/UserEditModal.vue";

type ListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type UsersResponse = {
  items: CrmUserRow[];
  meta: ListMeta;
};

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const filters = reactive({
  page: 1,
  limit: 20,
  role: "" as "" | "USER" | "COOK" | "ADMIN",
  isActive: "" as "" | "true" | "false",
  search: "",
});

const loading = ref(true);
const error = ref("");
const editOpen = ref(false);
const editUser = ref<CrmUserRow | null>(null);
const drawerOpen = ref(false);
const drawerUserId = ref<string | null>(null);
const data = ref<UsersResponse>({
  items: [],
  meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
});
// Taken from the list, so the drawer follows an edit made from it.
const drawerUser = computed(() => data.value.items.find((u) => u.id === drawerUserId.value) ?? null);

const roleOptions = [
  { value: "", label: "Все роли" },
  { value: "USER", label: "Клиент" },
  { value: "COOK", label: "Повар" },
  { value: "ADMIN", label: "Админ" },
];

const statusOptions = [
  { value: "", label: "Любой статус" },
  { value: "true", label: "Активен" },
  { value: "false", label: "Заблокирован" },
];

const tableColumns: UiTableColumn<CrmUserRow>[] = [
  { key: "imageUrl", label: "Фото", cellClass: "whitespace-nowrap" },
  {
    key: "name",
    label: "Имя",
    cellClass: "font-medium text-neutral-900",
    value: (row) =>
      [row.firstName, row.lastName].filter(Boolean).join(" ").trim() || "—",
  },
  { key: "phone", label: "Телефон", cellClass: "whitespace-nowrap text-xs" },
  { key: "role", label: "Роль", cellClass: "whitespace-nowrap text-xs", value: (row) => crmRoleLabel(row.role) },
  { key: "menusCount", label: "Меню", align: "right" },
  { key: "dishesCount", label: "Блюда", align: "right" },
  { key: "isActive", label: "Статус", cellClass: "whitespace-nowrap" },
  { key: "actions", label: "", align: "right", cellClass: "whitespace-nowrap" },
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

function normalizeUser(item: Record<string, unknown>): CrmUserRow {
  return {
    id: String(item.id ?? ""),
    phone: String(item.phone ?? "—"),
    email:
      typeof item.email === "string" && item.email.trim() ? item.email : null,
    firstName: String(item.firstName ?? ""),
    lastName:
      typeof item.lastName === "string" && item.lastName.trim()
        ? item.lastName
        : null,
    role: String(item.role ?? "—"),
    isActive: Boolean(item.isActive),
    imageUrl:
      typeof item.imageUrl === "string" && item.imageUrl.trim()
        ? item.imageUrl
        : null,
    cookId: typeof item.cookId === "string" && item.cookId ? item.cookId : null,
    businessName: typeof item.businessName === "string" ? item.businessName.trim() : "",
    dishesCount: typeof item.dishesCount === "number" ? item.dishesCount : null,
    menusCount: typeof item.menusCount === "number" ? item.menusCount : null,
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
    ...(filters.role ? { role: filters.role } : {}),
    ...(filters.isActive === "true"
      ? { isActive: true }
      : filters.isActive === "false"
        ? { isActive: false }
        : {}),
    ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
  };
}

function imageSrc(url: string | null) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${base.value}${url.startsWith("/") ? url : `/${url}`}`;
}

async function loadUsers() {
  loading.value = true;
  error.value = "";
  try {
    const url = `${base.value}/api/v1/crm/users`;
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
        .map((row) => normalizeUser(row)),
      meta: normalizeListMeta(payload.meta),
    };
  } catch (e) {
    error.value =
      e instanceof Error ? e.message : "Не удалось загрузить пользователей.";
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
  loadUsers();
}

function resetFilters() {
  filters.role = "";
  filters.isActive = "";
  filters.search = "";
  filters.limit = 20;
  filters.page = 1;
  loadUsers();
}

function openEdit(row: CrmUserRow) {
  editUser.value = { ...row };
  editOpen.value = true;
}

function openDrawer(row: CrmUserRow) {
  drawerUserId.value = row.id;
  drawerOpen.value = true;
}

function onEditSuccess() {
  loadUsers();
}

watch(
  () => filters.page,
  () => {
    loadUsers();
  },
);

onMounted(() => {
  loadUsers();
});
</script>

<template>
  <div
    class="rounded-t-3xl min-h-[calc(100vh-3.25rem)] bg-white px-4 py-6 pb-12 font-sans text-neutral-900 sm:px-6 md:px-8"
  >
    <header class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-900">Пользователи</h1>
        <p class="mt-1 text-sm text-neutral-500">
          Нажмите на человека, чтобы посмотреть его меню и блюда
        </p>
      </div>
      <button
        type="button"
        class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
        :disabled="loading"
        @click="loadUsers"
      >
        Обновить
      </button>
    </header>

    <div class="mb-4 flex flex-wrap items-end gap-3">
      <label class="flex min-w-[12rem] flex-col gap-1 text-xs text-neutral-500">
        Поиск
        <input
          v-model="filters.search"
          type="search"
          placeholder="Телефон, имя, email"
          class="h-10 rounded-lg border border-neutral-200 px-3 text-sm text-neutral-900"
          @keydown.enter.prevent="applyFilters"
        />
      </label>
      <UiSelect v-model="filters.role" label="Роль" :options="roleOptions" class="min-w-[10rem]"
        @change="applyFilters" />
      <UiSelect v-model="filters.isActive" label="Статус" :options="statusOptions" class="min-w-[10rem]"
        @change="applyFilters" />
      <div class="flex gap-2 pb-0.5">
        <button
          type="button"
          class="cursor-pointer rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white transition hover:bg-primary/90"
          @click="applyFilters"
        >
          Применить
        </button>
        <button
          type="button"
          class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700 transition hover:bg-neutral-50"
          @click="resetFilters"
        >
          Сбросить
        </button>
      </div>
    </div>

    <p v-if="error" class="mb-4 text-sm text-red-600">
      {{ error }}
    </p>

    <UiTable
      :columns="tableColumns"
      :rows="data.items"
      :loading="loading"
      :page="data.meta.page"
      :total-pages="data.meta.totalPages"
      :total="data.meta.total"
      :page-size="data.meta.limit"
      :row-key="(row) => row.id"
      clickable
      empty-text="Пользователи не найдены."
      @row-click="openDrawer"
      @update:page="(nextPage) => (filters.page = nextPage)"
    >
      <template #cell-imageUrl="{ row }">
        <div
          class="flex size-10 items-center justify-center overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-500"
        >
          <img
            v-if="imageSrc(row.imageUrl)"
            :src="imageSrc(row.imageUrl)!"
            alt=""
            class="size-full object-cover"
          />
          <span v-else>{{ (row.firstName?.[0] ?? "?").toUpperCase() }}</span>
        </div>
      </template>

      <template #cell-isActive="{ value }">
        <span
          class="inline-flex rounded-full border px-2 py-0.5 text-xs font-medium"
          :class="
            value
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          "
        >
          {{ value ? "Активен" : "Заблокирован" }}
        </span>
      </template>

      <template #cell-actions="{ row }">
        <button
          type="button"
          class="cursor-pointer rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-primary transition hover:border-primary/40 hover:bg-primary/5"
          @click.stop="openEdit(row)"
        >
          Изменить
        </button>
      </template>
    </UiTable>

    <UserFoodDrawer
      v-model:open="drawerOpen"
      :user="drawerUser"
      @edit="drawerUser && openEdit(drawerUser)"
    />

    <UserEditModal
      v-model:open="editOpen"
      :user="editUser"
      @success="onEditSuccess"
    />
  </div>
</template>
