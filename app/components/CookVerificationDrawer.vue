<script setup lang="ts">
import { message } from "ant-design-vue";
import {
  nextVerificationStatuses,
  formatVerificationStatusLabel,
  type VerificationStatus,
} from "~/constants/verificationStatuses";

const props = defineProps<{
  open: boolean;
  cookId: string | null;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  changed: [];
}>();

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const row = ref<CookVerificationRow | null>(null);
const loading = ref(false);
const loadError = ref("");
const busy = ref<"" | "approve" | "reject" | "status">("");
const address = ref("");
const rejectOpen = ref(false);
const rejectReason = ref("");
const statusDraft = ref<VerificationStatus | undefined>(undefined);

const drawerOpen = computed({
  get: () => props.open,
  set: (v: boolean) => emit("update:open", v),
});

// Only the statuses reachable from the current one (the API enforces the same map).
const statusOptions = computed(() =>
  nextVerificationStatuses(row.value?.status ?? "").map((s) => ({
    value: s,
    label: formatVerificationStatusLabel(s),
    dot: CRM_VERIFICATION_STATUS_DOT[s],
  })),
);

let loadSeq = 0;

async function load() {
  if (!props.cookId) return;
  const seq = ++loadSeq;
  loading.value = true;
  loadError.value = "";
  address.value = "";
  try {
    const res = await fetchWithAuthRetry<unknown>(
      `${base.value}/api/v1/crm/cooks/verifications/${encodeURIComponent(props.cookId)}`,
    );
    if (seq !== loadSeq) return;
    row.value = toCookVerificationRow(crmUnwrap<Record<string, unknown>>(res) ?? {}, base.value);
    statusDraft.value = undefined;
    void loadAddress(seq);
  } catch (e) {
    if (seq !== loadSeq) return;
    loadError.value = crmError(e, "Не удалось загрузить заявку.");
    row.value = null;
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

/** The cook stores only coordinates; the readable address comes from `/geo/reverse`. */
async function loadAddress(seq: number) {
  const r = row.value;
  if (!r || r.lat === null || r.lng === null) return;
  try {
    const raw = await $fetch<unknown>(`${base.value}/api/v1/geo/reverse`, {
      query: { lat: r.lat, lng: r.lng, lang: "ru" },
    });
    const name = crmUnwrap<Record<string, unknown>>(raw)?.displayName;
    if (seq === loadSeq) address.value = typeof name === "string" && name.trim() ? name.trim() : "Точка на карте";
  } catch {
    if (seq === loadSeq) address.value = "Точка на карте";
  }
}

watch(
  () => [props.open, props.cookId] as const,
  ([open, id]) => {
    if (open && id) void load();
  },
  { immediate: true },
);

async function setStatus(status: VerificationStatus, kind: "approve" | "reject" | "status", reason?: string) {
  if (!row.value) return;
  busy.value = kind;
  try {
    const body: Record<string, string> = { status };
    if (status === "REJECTED") body.rejectionReason = (reason ?? "").trim();
    await fetchWithAuthRetry(
      `${base.value}/api/v1/crm/cooks/verifications/${encodeURIComponent(row.value.cookId)}/status`,
      { method: "PATCH", body },
    );
    message.success(
      status === "APPROVED" ? "Повар одобрен" : status === "REJECTED" ? "Заявка отклонена" : "Статус обновлён",
    );
    rejectOpen.value = false;
    emit("changed");
    await load();
  } catch (e) {
    message.error(crmError(e));
  } finally {
    busy.value = "";
  }
}

function openReject() {
  rejectReason.value = row.value?.rejectionReason ?? "";
  rejectOpen.value = true;
}

function confirmReject() {
  if (!rejectReason.value.trim()) {
    message.warning("Укажите причину отклонения");
    return;
  }
  void setStatus("REJECTED", "reject", rejectReason.value);
}

function saveStatus() {
  if (!statusDraft.value) return;
  if (statusDraft.value === "REJECTED") {
    openReject();
    return;
  }
  void setStatus(statusDraft.value, "status");
}
</script>

<template>
  <a-drawer v-model:open="drawerOpen" placement="right" width="min(560px, 100vw)" :body-style="{ padding: '16px' }"
    destroy-on-close>
    <template #title>
      <span>{{ row?.businessName ?? "Заявка повара" }}</span>
    </template>

    <div v-if="loading && !row" class="flex justify-center py-16">
      <a-spin />
    </div>
    <a-alert v-else-if="loadError" type="error" :message="loadError" show-icon />

    <div v-else-if="row" class="flex flex-col gap-4 text-sm">
      <section class="flex flex-wrap items-center gap-2">
        <VerificationStatusTag :status="row.status" />
        <span class="text-xs text-neutral-500">
          {{ row.hasDocuments ? `Подано ${row.submittedAt}` : "Документы ещё не поданы" }}
        </span>
        <p v-if="row.rejectionReason" class="m-0 w-full rounded-lg bg-red-50 px-3 py-2 text-red-700">
          Причина отклонения: {{ row.rejectionReason }}
        </p>
      </section>

      <section v-if="row.hasDocuments && row.status !== 'APPROVED'"
        class="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
        <h3 class="mb-2 text-sm font-semibold">Решение по заявке</h3>
        <p class="mb-3 text-neutral-700">Проверьте фото кухни и документы ниже.</p>
        <div class="flex flex-wrap gap-2">
          <a-popconfirm title="Одобрить повара? Он появится у клиентов." ok-text="Да, одобрить" cancel-text="Нет"
            @confirm="setStatus('APPROVED', 'approve')">
            <a-button type="primary" :loading="busy === 'approve'" :disabled="!!busy && busy !== 'approve'"
              class="flex-1 sm:flex-none">Одобрить</a-button>
          </a-popconfirm>
          <a-button v-if="row.status !== 'REJECTED'" danger :disabled="!!busy" class="flex-1 sm:flex-none"
            @click="openReject">Отклонить</a-button>
        </div>
      </section>

      <section class="grid gap-3 sm:grid-cols-2">
        <div class="rounded-xl border border-neutral-200 p-3">
          <p class="m-0 text-xs text-neutral-500">Повар</p>
          <p class="m-0 font-medium">{{ row.ownerName || "—" }}</p>
          <a v-if="row.phone" :href="crmTel(row.phone)">{{ row.phone }}</a>
        </div>
        <div class="rounded-xl border border-neutral-200 p-3">
          <p class="m-0 text-xs text-neutral-500">Адрес кухни</p>
          <template v-if="row.mapsUrl">
            <p class="m-0 font-medium">{{ address || "Определяем адрес…" }}</p>
            <a :href="row.mapsUrl" target="_blank" rel="noopener noreferrer">Открыть в 2GIS</a>
          </template>
          <p v-else class="m-0 text-neutral-500">Не указан</p>
        </div>
      </section>

      <section v-if="row.hasDocuments">
        <h3 class="mb-2 text-sm font-semibold">Фото кухни · {{ row.photos.length }}</h3>
        <a-image-preview-group v-if="row.photos.length">
          <div class="grid grid-cols-3 gap-2">
            <a-image v-for="(url, i) in row.photos" :key="url" :src="url" :alt="`Фото кухни ${i + 1}`"
              class="aspect-square w-full rounded-lg object-cover" />
          </div>
        </a-image-preview-group>
        <p v-else class="m-0 text-neutral-500">Фото нет.</p>

        <h3 class="mb-2 mt-4 text-sm font-semibold">Документы · {{ row.docs.length }}</h3>
        <ul v-if="row.docs.length" class="m-0 flex list-none flex-col gap-2 p-0">
          <li v-for="doc in row.docs" :key="doc.url">
            <a :href="doc.url" target="_blank" rel="noopener noreferrer"
              class="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 px-3 py-2 font-medium no-underline hover:bg-neutral-50">
              <span>{{ doc.label }}</span>
              <span class="text-xs text-neutral-500">{{ crmIsPdf(doc.url) ? "PDF" : "Фото" }} · открыть</span>
            </a>
          </li>
        </ul>
        <p v-else class="m-0 text-neutral-500">Документов нет.</p>
      </section>

      <section v-if="statusOptions.length" class="flex items-end gap-2 border-t border-neutral-100 pt-3">
        <UiSelect v-model="statusDraft" label="Изменить статус вручную" :options="statusOptions"
          placeholder="Новый статус" class="flex-1" />
        <div class="contents">
          <a-button class="h-10" :disabled="!statusDraft || statusDraft === row.status" :loading="busy === 'status'"
            @click="saveStatus">OK</a-button>
        </div>
      </section>
    </div>

    <a-modal v-model:open="rejectOpen" title="Отклонить заявку" ok-text="Отклонить" cancel-text="Отмена"
      :ok-button-props="{ danger: true, loading: busy === 'reject' }" @ok="confirmReject">
      <p class="mb-2 text-sm text-neutral-600">Повар увидит причину в приложении.</p>
      <a-textarea v-model:value="rejectReason" :rows="3" placeholder="Например: на фото не видно рабочую поверхность" />
    </a-modal>
  </a-drawer>
</template>
