<script setup lang="ts">
import type { ColumnType } from "ant-design-vue/es/table/interface";
import {
  VERIFICATION_STATUSES,
  formatVerificationStatusLabel,
  type VerificationStatus,
} from "~/constants/verificationStatuses";

const route = useRoute();
const router = useRouter();
const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

/** "review" = applications waiting for a decision (UNDER_REVIEW), "all" = every cook. */
const view = ref<"review" | "all">("review");
const statusFilter = ref<VerificationStatus | undefined>(undefined);
const page = ref(1);
const limit = ref(20);

const loading = ref(true);
const error = ref("");
const rows = ref<CookVerificationRow[]>([]);
const meta = ref<CrmListMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });

const drawerOpen = ref(false);
const selectedId = ref<string | null>(null);

const viewOptions = [
  { value: "review", label: "На проверке" },
  { value: "all", label: "Все повара" },
];
const statusOptions = VERIFICATION_STATUSES.map((s) => ({
  value: s,
  label: formatVerificationStatusLabel(s),
  dot: CRM_VERIFICATION_STATUS_DOT[s],
}));

let loadSeq = 0;

async function loadList() {
  const seq = ++loadSeq;
  loading.value = true;
  error.value = "";
  try {
    const query: Record<string, unknown> = { page: page.value, limit: limit.value };
    const status = view.value === "review" ? "UNDER_REVIEW" : statusFilter.value;
    if (status) query.status = status;
    const res = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/cooks/verifications`, { query });
    if (seq !== loadSeq) return;
    const payload = crmUnwrap<Record<string, unknown>>(res) ?? {};
    const items = Array.isArray(payload.items) ? (payload.items as Record<string, unknown>[]) : [];
    rows.value = items.filter((x) => x && typeof x === "object").map((x) => toCookVerificationRow(x, base.value));
    meta.value = crmMeta(payload.meta, page.value, limit.value);
  } catch (e) {
    if (seq !== loadSeq) return;
    error.value = crmError(e, "Не удалось загрузить заявки.");
    rows.value = [];
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function onViewChange() {
  page.value = 1;
  statusFilter.value = undefined;
  void loadList();
}

function onStatusChange() {
  page.value = 1;
  void loadList();
}

function onPage(p: number, size: number) {
  if (size !== limit.value) {
    limit.value = size;
    page.value = 1;
  } else {
    page.value = p;
  }
  void loadList();
}

function openCook(id: string) {
  selectedId.value = id;
  drawerOpen.value = true;
  if (route.query.cook !== id) {
    void router.replace({ query: { ...route.query, cook: id } });
  }
}

watch(drawerOpen, (open) => {
  if (!open && route.query.cook) {
    const { cook: _omit, ...rest } = route.query;
    void router.replace({ query: rest });
  }
});

const columns: ColumnType<CookVerificationRow>[] = [
  {
    title: "№", key: "index", width: 56, align: "right",
    customRender: ({ index }) => (meta.value.page - 1) * meta.value.limit + index + 1,
  },
  { title: "Повар", key: "cook" },
  { title: "Статус", key: "status", width: 150 },
  { title: "Фото кухни", key: "photos", width: 190 },
  { title: "Документы", key: "docs", width: 120, align: "center" },
  { title: "Адрес", key: "address", width: 110 },
  { title: "Подано", dataIndex: "submittedAt", key: "submittedAt", width: 150 },
];

function customRow(record: CookVerificationRow) {
  return { onClick: () => openCook(record.cookId), class: "cursor-pointer" };
}

const emptyText = computed(() =>
  view.value === "review" ? "Нет заявок, ожидающих проверки" : "Поваров нет",
);

onMounted(() => {
  const fromQuery = typeof route.query.cook === "string" ? route.query.cook : "";
  if (fromQuery) {
    view.value = "all";
    openCook(fromQuery);
  }
  void loadList();
});
</script>

<template>
  <div class="px-4 py-5 sm:px-6 md:px-8">
    <header class="mb-4 flex items-center justify-between gap-3">
      <h1 class="m-0 text-xl font-semibold sm:text-2xl">Верификация поваров</h1>
      <a-button :loading="loading" @click="loadList">Обновить</a-button>
    </header>

    <div class="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
      <a-segmented v-model:value="view" :options="viewOptions" @change="onViewChange" />
      <UiSelect v-if="view === 'all'" v-model="statusFilter" :options="statusOptions" allow-clear
        placeholder="Любой статус" class="w-full sm:w-60" @change="onStatusChange" />
      <span class="text-xs text-neutral-500 sm:ml-auto">Всего: {{ meta.total }}</span>
    </div>

    <a-alert v-if="error" type="error" :message="error" show-icon class="mb-4" />

    <!-- Desktop table -->
    <div class="hidden md:block">
      <a-table size="middle" row-key="cookId" :columns="columns" :data-source="rows" :loading="loading"
        :pagination="false" :custom-row="customRow" :scroll="{ x: 1000 }">
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'cook'">
            <div class="leading-tight">
              <div class="font-medium">{{ record.businessName }}</div>
              <div class="text-xs text-neutral-500">
                {{ [record.ownerName, record.phone].filter(Boolean).join(" · ") || "—" }}
              </div>
            </div>
          </template>
          <template v-else-if="column.key === 'status'">
            <div class="flex flex-col items-start gap-1">
              <VerificationStatusTag :status="record.status" />
              <span v-if="record.status === 'REJECTED' && record.rejectionReason"
                class="max-w-[140px] truncate text-xs text-red-600" :title="record.rejectionReason">
                {{ record.rejectionReason }}
              </span>
            </div>
          </template>
          <template v-else-if="column.key === 'photos'">
            <div v-if="record.photos.length" class="flex items-center gap-1">
              <img v-for="url in record.photos.slice(0, 3)" :key="url" :src="url" alt="" loading="lazy"
                class="h-9 w-9 rounded-md border border-neutral-200 object-cover" />
              <span v-if="record.photos.length > 3" class="text-xs text-neutral-500">+{{ record.photos.length - 3 }}</span>
            </div>
            <span v-else class="text-xs text-neutral-400">{{ record.hasDocuments ? "Нет фото" : "Не подано" }}</span>
          </template>
          <template v-else-if="column.key === 'docs'">
            <span class="tabular-nums" :class="record.docs.length ? '' : 'text-neutral-400'">{{ record.docs.length }}</span>
          </template>
          <template v-else-if="column.key === 'address'">
            <a v-if="record.mapsUrl" :href="record.mapsUrl" target="_blank" rel="noopener noreferrer" @click.stop>2GIS</a>
            <span v-else class="text-xs text-neutral-400">—</span>
          </template>
        </template>
        <template #emptyText>
          <a-empty :description="emptyText" />
        </template>
      </a-table>
    </div>

    <!-- Mobile cards -->
    <div class="md:hidden">
      <div v-if="loading && !rows.length" class="flex justify-center py-12"><a-spin /></div>
      <a-empty v-else-if="!rows.length" class="py-8" :description="emptyText" />
      <ul v-else class="m-0 flex list-none flex-col gap-2 p-0">
        <li v-for="r in rows" :key="r.cookId">
          <button type="button"
            class="w-full cursor-pointer rounded-xl border border-neutral-200 bg-white p-3 text-left active:bg-neutral-50"
            @click="openCook(r.cookId)">
            <div class="flex items-start justify-between gap-2">
              <span class="min-w-0 truncate font-semibold">{{ r.businessName }}</span>
              <VerificationStatusTag :status="r.status" />
            </div>
            <p class="m-0 mt-1 truncate text-sm text-neutral-700">
              {{ [r.ownerName, r.phone].filter(Boolean).join(" · ") || "—" }}
            </p>
            <p class="m-0 truncate text-xs text-neutral-500">
              {{ r.hasDocuments ? `Фото ${r.photos.length} · документов ${r.docs.length} · ${r.submittedAt}` : "Документы не поданы" }}
            </p>
          </button>
        </li>
      </ul>
    </div>

    <div v-if="meta.total > meta.limit" class="mt-4 flex justify-center">
      <a-pagination :current="meta.page" :page-size="meta.limit" :total="meta.total" size="small"
        :show-size-changer="false" @change="onPage" />
    </div>

    <CookVerificationDrawer v-model:open="drawerOpen" :cook-id="selectedId" @changed="loadList" />
  </div>
</template>
