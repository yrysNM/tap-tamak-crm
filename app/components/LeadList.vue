<script setup lang="ts">
import { message } from "ant-design-vue";

const props = defineProps<{
  title: string;
  /** Which form the leads came from: `tilda` is the cook form, `site` the landing contact form. */
  source: "tilda" | "site";
}>();

type Rec = Record<string, unknown>;
type LeadStatus = "NEW" | "CONTACTED" | "ARCHIVED";

type Lead = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  message: string;
  status: LeadStatus;
  source: string;
  createdAt: string;
};

const STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "Новая",
  CONTACTED: "Связались",
  ARCHIVED: "Архив",
};
const STATUS_COLORS: Record<LeadStatus, string> = {
  NEW: "blue",
  CONTACTED: "green",
  ARCHIVED: "default",
};

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const filter = ref<"" | LeadStatus>("NEW");
const email = ref("");
const page = ref(1);
const limit = 20;

const loading = ref(true);
const error = ref("");
const leads = ref<Lead[]>([]);
const meta = ref<CrmListMeta>({ page: 1, limit, total: 0, totalPages: 1 });
const savingId = ref<string | null>(null);

const filterOptions = [
  { value: "NEW", label: "Новые" },
  { value: "CONTACTED", label: "Связались" },
  { value: "ARCHIVED", label: "Архив" },
  { value: "", label: "Все" },
];

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/** Tilda forms put the phone in rawPayload under different keys. */
function phoneFromPayload(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "";
  for (const [k, v] of Object.entries(raw as Rec)) {
    if (/phone|телефон|tel/i.test(k) && typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function toLead(o: Rec): Lead {
  const status = str(o.status) as LeadStatus;
  return {
    id: String(o.id ?? ""),
    fullName: str(o.fullName) || "—",
    email: str(o.email),
    phone: phoneFromPayload(o.rawPayload),
    message: str(o.message),
    status: status in STATUS_LABELS ? status : "NEW",
    source: str(o.source),
    createdAt: crmDate(o.createdAt),
  };
}

async function load() {
  loading.value = true;
  error.value = "";
  try {
    const query: Rec = { page: page.value, limit, source: props.source };
    if (filter.value) query.status = filter.value;
    if (email.value.trim()) query.email = email.value.trim();
    const res = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/cook-leads`, { query });
    const payload = crmUnwrap<Rec>(res) ?? {};
    const items = Array.isArray(payload.items) ? (payload.items as Rec[]) : [];
    leads.value = items.map(toLead);
    meta.value = crmMeta(payload.meta, page.value, limit);
  } catch (e) {
    error.value = crmError(e, "Не удалось загрузить заявки.");
    leads.value = [];
  } finally {
    loading.value = false;
  }
}

function reload() {
  page.value = 1;
  void load();
}

async function setStatus(lead: Lead, status: LeadStatus) {
  if (lead.status === status) return;
  savingId.value = lead.id;
  try {
    await fetchWithAuthRetry(`${base.value}/api/v1/crm/cook-leads/${encodeURIComponent(lead.id)}`, {
      method: "PATCH",
      body: { status },
    });
    message.success(`Статус: ${STATUS_LABELS[status]}`);
    // Drop the card from a filtered list so the queue shrinks as you work.
    if (filter.value && filter.value !== status) {
      leads.value = leads.value.filter((l) => l.id !== lead.id);
      meta.value = { ...meta.value, total: Math.max(0, meta.value.total - 1) };
    } else {
      lead.status = status;
    }
  } catch (e) {
    message.error(crmError(e));
  } finally {
    savingId.value = null;
  }
}

function onPage(p: number) {
  page.value = p;
  void load();
}

onMounted(load);
</script>

<template>
  <div class="px-4 py-5 sm:px-6 md:px-8">
    <header class="mb-4 flex items-center justify-between gap-3">
      <h1 class="m-0 text-xl font-semibold sm:text-2xl">{{ title }}</h1>
      <a-button :loading="loading" @click="load">Обновить</a-button>
    </header>

    <div class="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
      <a-segmented v-model:value="filter" :options="filterOptions" @change="reload" />
      <a-input-search v-model:value="email" placeholder="Поиск по email" allow-clear class="w-full sm:w-64"
        @search="reload" />
      <span class="text-xs text-neutral-500 sm:ml-auto">Всего: {{ meta.total }}</span>
    </div>

    <a-alert v-if="error" type="error" :message="error" show-icon class="mb-4" />

    <div v-if="loading && !leads.length" class="flex justify-center py-12"><a-spin /></div>
    <a-empty v-else-if="!leads.length" description="Заявок нет" class="py-8" />

    <ul v-else class="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">
      <li v-for="lead in leads" :key="lead.id" class="flex flex-col gap-2 rounded-xl border border-neutral-200 p-3">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="m-0 truncate font-semibold">{{ lead.fullName }}</p>
            <p class="m-0 text-xs text-neutral-500">{{ lead.createdAt }}</p>
          </div>
          <a-tag :color="STATUS_COLORS[lead.status]" class="m-0">{{ STATUS_LABELS[lead.status] }}</a-tag>
        </div>

        <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a v-if="lead.phone" :href="crmTel(lead.phone)">{{ lead.phone }}</a>
          <a v-if="lead.email" :href="`mailto:${lead.email}`" class="break-all">{{ lead.email }}</a>
        </div>

        <p v-if="lead.message" class="m-0 whitespace-pre-line text-sm text-neutral-700">{{ lead.message }}</p>

        <div class="mt-auto flex flex-wrap gap-2 pt-1">
          <a-button v-if="lead.status !== 'CONTACTED'" type="primary" size="small" :loading="savingId === lead.id"
            @click="setStatus(lead, 'CONTACTED')">Связались</a-button>
          <a-button v-if="lead.status !== 'ARCHIVED'" size="small" :disabled="savingId === lead.id"
            @click="setStatus(lead, 'ARCHIVED')">В архив</a-button>
          <a-button v-if="lead.status !== 'NEW'" size="small" type="text" :disabled="savingId === lead.id"
            @click="setStatus(lead, 'NEW')">Вернуть в новые</a-button>
        </div>
      </li>
    </ul>

    <div v-if="meta.total > meta.limit" class="mt-4 flex justify-center">
      <a-pagination :current="meta.page" :page-size="meta.limit" :total="meta.total" size="small"
        :show-size-changer="false" @change="onPage" />
    </div>
  </div>
</template>
