<script setup lang="ts">
import { message } from "ant-design-vue";

type Rec = Record<string, unknown>;
type ReportStatus = "PENDING" | "RESOLVED" | "DISMISSED";
type Action = "DEACTIVATE_USER" | "HIDE_DISH" | "REJECT_COOK";

type Report = {
  id: string;
  status: ReportStatus;
  reason: string;
  details: string;
  targetType: string;
  targetLabel: string;
  targetPhone: string;
  targetActive: boolean;
  targetHasCook: boolean;
  reporter: string;
  createdAt: string;
  isOverdue: boolean;
  resolutionAction: string;
  resolutionNote: string;
  resolvedBy: string;
  resolvedAt: string;
};

const REASONS: Record<string, string> = {
  SPAM: "Спам",
  HARASSMENT: "Оскорбления",
  HATE: "Разжигание ненависти",
  OFFENSIVE_CONTENT: "Неприемлемый контент",
  FRAUD: "Мошенничество",
  OTHER: "Другое",
};
const TARGETS: Record<string, string> = { COOK: "Повар", DISH: "Блюдо", USER: "Пользователь" };
const ACTIONS: Record<Action, string> = {
  DEACTIVATE_USER: "Заблокировать пользователя",
  HIDE_DISH: "Скрыть блюдо",
  REJECT_COOK: "Отозвать верификацию повара",
};
const STATUS_LABELS: Record<ReportStatus, string> = {
  PENDING: "Ожидает",
  RESOLVED: "Решено",
  DISMISSED: "Отклонено",
};

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const filter = ref<ReportStatus>("PENDING");
const page = ref(1);
const limit = 20;
const loading = ref(true);
const error = ref("");
const reports = ref<Report[]>([]);
const meta = ref<CrmListMeta>({ page: 1, limit, total: 0, totalPages: 1 });

const filterOptions = [
  { value: "PENDING", label: "Ожидают" },
  { value: "RESOLVED", label: "Решено" },
  { value: "DISMISSED", label: "Отклонено" },
];

/* resolve modal */
const modalOpen = ref(false);
const target = ref<Report | null>(null);
const decision = ref<"RESOLVED" | "DISMISSED">("RESOLVED");
const action = ref<Action | "">("");
const note = ref("");
const saving = ref(false);

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function toReport(o: Rec): Report {
  const tu = (o.targetUser ?? null) as Rec | null;
  const cook = (tu?.cook ?? null) as Rec | null;
  const rb = (o.resolvedBy ?? null) as Rec | null;
  const targetType = str(o.targetType);
  const name = crmFullName(tu);
  const business = str(cook?.businessName);
  return {
    id: String(o.id ?? ""),
    status: (str(o.status) as ReportStatus) || "PENDING",
    reason: REASONS[str(o.reason)] ?? str(o.reason),
    details: str(o.details),
    targetType,
    targetLabel: [business, name].filter(Boolean).join(" · ") || "—",
    targetPhone: str(tu?.phone),
    targetActive: tu?.isActive !== false,
    targetHasCook: !!cook,
    reporter: crmFullName(o.reporter) || str((o.reporter as Rec | null)?.phone) || "—",
    createdAt: crmDate(o.createdAt),
    isOverdue: o.isOverdue === true,
    resolutionAction: ACTIONS[str(o.resolutionAction) as Action] ?? "",
    resolutionNote: str(o.resolutionNote),
    resolvedBy: crmFullName(rb),
    resolvedAt: o.resolvedAt ? crmDate(o.resolvedAt) : "",
  };
}

async function load() {
  loading.value = true;
  error.value = "";
  try {
    const res = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/moderation/reports`, {
      query: { page: page.value, limit, status: filter.value },
    });
    const payload = crmUnwrap<Rec>(res) ?? {};
    const items = Array.isArray(payload.items) ? (payload.items as Rec[]) : [];
    reports.value = items.map(toReport);
    meta.value = crmMeta(payload.meta, page.value, limit);
  } catch (e) {
    error.value = crmError(e, "Не удалось загрузить жалобы.");
    reports.value = [];
  } finally {
    loading.value = false;
  }
}

function reload() {
  page.value = 1;
  void load();
}

function onPage(p: number) {
  page.value = p;
  void load();
}

const actionOptions = computed(() => {
  const r = target.value;
  if (!r) return [];
  const list: { value: Action | ""; label: string }[] = [{ value: "", label: "Без действия" }];
  if (r.targetType === "DISH") list.push({ value: "HIDE_DISH", label: ACTIONS.HIDE_DISH });
  if (r.targetType === "COOK" || r.targetHasCook) {
    list.push({ value: "REJECT_COOK", label: ACTIONS.REJECT_COOK });
  }
  list.push({ value: "DEACTIVATE_USER", label: ACTIONS.DEACTIVATE_USER });
  return list;
});

function openResolve(r: Report, d: "RESOLVED" | "DISMISSED") {
  target.value = r;
  decision.value = d;
  action.value = "";
  note.value = "";
  modalOpen.value = true;
}

async function submit() {
  if (!target.value) return;
  saving.value = true;
  try {
    const body: Rec = { status: decision.value };
    if (decision.value === "RESOLVED" && action.value) body.action = action.value;
    if (note.value.trim()) body.resolutionNote = note.value.trim();
    await fetchWithAuthRetry(
      `${base.value}/api/v1/crm/moderation/reports/${encodeURIComponent(target.value.id)}`,
      { method: "PATCH", body },
    );
    message.success(decision.value === "RESOLVED" ? "Жалоба решена" : "Жалоба отклонена");
    modalOpen.value = false;
    void load();
  } catch (e) {
    message.error(crmError(e));
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="px-4 py-5 sm:px-6 md:px-8">
    <header class="mb-4 flex items-center justify-between gap-3">
      <h1 class="m-0 text-xl font-semibold sm:text-2xl">Модерация</h1>
      <a-button :loading="loading" @click="load">Обновить</a-button>
    </header>

    <div class="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
      <a-segmented v-model:value="filter" :options="filterOptions" @change="reload" />
      <span class="text-xs text-neutral-500 sm:ml-auto">Всего: {{ meta.total }}</span>
    </div>

    <a-alert v-if="error" type="error" :message="error" show-icon class="mb-4" />

    <div v-if="loading && !reports.length" class="flex justify-center py-12"><a-spin /></div>
    <a-empty v-else-if="!reports.length"
      :description="filter === 'PENDING' ? 'Новых жалоб нет' : 'Пусто'" class="py-8" />

    <ul v-else class="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">
      <li v-for="r in reports" :key="r.id" class="flex flex-col gap-2 rounded-xl border p-3"
        :class="r.isOverdue ? 'border-red-300 bg-red-50/40' : 'border-neutral-200'">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="m-0 font-semibold">{{ r.reason }}</p>
            <p class="m-0 text-xs text-neutral-500">{{ r.createdAt }} · от {{ r.reporter }}</p>
          </div>
          <a-tag v-if="r.isOverdue" color="error" class="m-0">Больше 24 ч</a-tag>
          <a-tag v-else-if="r.status !== 'PENDING'" :color="r.status === 'RESOLVED' ? 'success' : 'default'"
            class="m-0">{{ STATUS_LABELS[r.status] }}</a-tag>
        </div>

        <div class="rounded-lg bg-neutral-50 px-3 py-2 text-sm">
          <span class="text-neutral-500">{{ TARGETS[r.targetType] ?? r.targetType }}:</span>
          {{ r.targetLabel }}
          <a v-if="r.targetPhone" :href="crmTel(r.targetPhone)" class="ml-1 whitespace-nowrap">{{ r.targetPhone }}</a>
          <a-tag v-if="!r.targetActive" color="error" class="ml-1">заблокирован</a-tag>
        </div>

        <p v-if="r.details" class="m-0 whitespace-pre-line text-sm text-neutral-700">«{{ r.details }}»</p>

        <p v-if="r.status !== 'PENDING'" class="m-0 text-xs text-neutral-500">
          {{ r.resolutionAction || "Без действия" }}<template v-if="r.resolvedBy"> · {{ r.resolvedBy }}</template>
          <template v-if="r.resolvedAt"> · {{ r.resolvedAt }}</template>
          <template v-if="r.resolutionNote"><br>{{ r.resolutionNote }}</template>
        </p>

        <div v-if="r.status === 'PENDING'" class="mt-auto flex gap-2 pt-1">
          <a-button type="primary" size="small" @click="openResolve(r, 'RESOLVED')">Принять меры</a-button>
          <a-button size="small" @click="openResolve(r, 'DISMISSED')">Отклонить</a-button>
        </div>
      </li>
    </ul>

    <div v-if="meta.total > meta.limit" class="mt-4 flex justify-center">
      <a-pagination :current="meta.page" :page-size="meta.limit" :total="meta.total" size="small"
        :show-size-changer="false" @change="onPage" />
    </div>

    <a-modal v-model:open="modalOpen" :title="decision === 'RESOLVED' ? 'Принять меры' : 'Отклонить жалобу'"
      ok-text="Сохранить" cancel-text="Отмена" :confirm-loading="saving" @ok="submit">
      <template v-if="target">
        <p class="mb-3 text-sm text-neutral-600">
          {{ target.reason }} · {{ TARGETS[target.targetType] ?? target.targetType }}: {{ target.targetLabel }}
        </p>
        <a-form layout="vertical">
          <a-form-item v-if="decision === 'RESOLVED'" label="Действие">
            <a-radio-group v-model:value="action" class="flex flex-col gap-2">
              <a-radio v-for="o in actionOptions" :key="o.value" :value="o.value">{{ o.label }}</a-radio>
            </a-radio-group>
          </a-form-item>
          <a-form-item label="Комментарий (необязательно)" class="mb-0">
            <a-textarea v-model:value="note" :rows="2" :maxlength="2000" />
          </a-form-item>
        </a-form>
      </template>
    </a-modal>
  </div>
</template>
