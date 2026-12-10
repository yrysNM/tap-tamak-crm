<script setup lang="ts">
import {
  formatVerificationStatusLabel,
  type VerificationStatus as VerificationStatusType,
} from "~/constants/verificationStatuses";

type DocumentLink = { label: string; url: string };

type ListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type VerificationView = {
  cookId: string;
  verificationStatus: string;
  businessName: string;
  userLabel: string;
  addressLabel: string;
  mapsUrl: string;
  lat: number | null;
  lng: number | null;
  rejectionReason: string;
  submittedAtLabel: string;
  imageUrls: string[];
  documentLinks: DocumentLink[];
  noDocuments: boolean;
};

enum VerificationStatus {
  PENDING = "PENDING",
  UNDER_REVIEW = "UNDER_REVIEW",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

const VERIFICATION_STATUS_OPTIONS: VerificationStatusType[] = [
  VerificationStatus.PENDING,
  VerificationStatus.UNDER_REVIEW,
  VerificationStatus.APPROVED,
  VerificationStatus.REJECTED,
];

function errMessage(e: unknown): string {
  if (e && typeof e === "object" && "data" in e) {
    const d = (e as { data?: { message?: string } }).data;
    if (d?.message) return d.message;
  }
  if (e instanceof Error) return e.message;
  return "Ошибка запроса";
}

function unwrapData<T extends Record<string, unknown>>(raw: unknown): T | null {
  if (raw == null) return null;
  if (typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.data && typeof o.data === "object") {
    return o.data as T;
  }
  return o as T;
}

function normalizeAssetUrl(raw: string, apiOrigin: string): string {
  const s = raw.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("/")) return `${apiOrigin}${s}`;
  return s;
}

function isPdfUrl(url: string): boolean {
  const path = url.split("?")[0]?.toLowerCase() ?? "";
  return path.endsWith(".pdf");
}

function pushUnique(arr: string[], seen: Set<string>, url: string) {
  if (!url || seen.has(url)) return;
  seen.add(url);
  arr.push(url);
}

function collectUrlStrings(
  value: unknown,
  bucket: string[],
  seen: Set<string>,
) {
  if (value == null) return;
  if (typeof value === "string") {
    const t = value.trim();
    if (t && (/^https?:\/\//i.test(t) || t.startsWith("/")))
      pushUnique(bucket, seen, t);
    return;
  }
  if (Array.isArray(value)) {
    for (const v of value) collectUrlStrings(v, bucket, seen);
    return;
  }
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    for (const k of [
      "url",
      "fileUrl",
      "src",
      "href",
      "path",
      "pdfUrl",
      "photoUrl",
      "imageUrl",
      "file",
    ]) {
      if (typeof o[k] === "string") collectUrlStrings(o[k], bucket, seen);
    }
  }
}

function firstString(o: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function formatIsoLabel(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "";
  const dt = new Date(raw.trim());
  return Number.isNaN(dt.getTime())
    ? raw.trim()
    : dt.toLocaleString("ru-RU", {
      dateStyle: "medium",
      timeStyle: "short",
    });
}

function extractFromDocuments(
  documents: unknown,
  apiOrigin: string,
): Pick<
  VerificationView,
  | "rejectionReason"
  | "submittedAtLabel"
  | "imageUrls"
  | "documentLinks"
  | "noDocuments"
> {
  const imageUrls: string[] = [];
  const documentLinks: DocumentLink[] = [];
  const seenImg = new Set<string>();
  const seenDoc = new Set<string>();

  const norm = (u: string) => normalizeAssetUrl(u, apiOrigin);

  function addDocumentLink(label: string, raw: string) {
    const n = norm(raw);
    if (!n || seenDoc.has(n)) return;
    seenDoc.add(n);
    documentLinks.push({ label, url: n });
  }

  if (documents === null) {
    return {
      rejectionReason: "",
      submittedAtLabel: "",
      imageUrls,
      documentLinks,
      noDocuments: true,
    };
  }

  if (documents == null || typeof documents !== "object") {
    return {
      rejectionReason: "",
      submittedAtLabel: "",
      imageUrls,
      documentLinks,
      noDocuments: false,
    };
  }

  const d = documents as Record<string, unknown>;

  const rejectionReason = firstString(d, [
    "rejectionReason",
    "rejectReason",
    "rejectionMessage",
    "reason",
  ]);

  const submittedAtLabel = formatIsoLabel(
    d.submittedAt ??
    d.submitted_at ??
    d.createdAt ??
    d.updatedAt ??
    d.submittedOn,
  );

  const photoKeys = [
    "kitchenPhotoUrls",
    "kitchenPhotos",
    "kitchenImages",
    "photoUrls",
    "photos",
    "images",
  ];

  const rawPhotos: string[] = [];
  const seenP = new Set<string>();
  for (const k of photoKeys) {
    if (k in d) collectUrlStrings(d[k], rawPhotos, seenP);
  }

  for (const u of rawPhotos) {
    const n = norm(u);
    if (!n) continue;
    if (isPdfUrl(n)) addDocumentLink("Документ", u);
    else pushUnique(imageUrls, seenImg, n);
  }

  const cert =
    typeof d.certificateUrl === "string" ? d.certificateUrl.trim() : "";
  if (cert) addDocumentLink("Сертификат", cert);

  const health =
    typeof d.healthCertUrl === "string" ? d.healthCertUrl.trim() : "";
  if (health) addDocumentLink("Санитарная книжка", health);

  const pdfKeys = [
    "pdfUrls",
    "pdfs",
    "pdfFiles",
    "pdfDocuments",
    "documentsPdf",
  ];
  const rawPdfs: string[] = [];
  const seenPdf = new Set<string>();
  for (const k of pdfKeys) {
    if (k in d) collectUrlStrings(d[k], rawPdfs, seenPdf);
  }

  let genericIdx = 0;
  for (const u of rawPdfs) {
    const n = norm(u);
    if (!n || seenDoc.has(n)) continue;
    genericIdx += 1;
    addDocumentLink(
      rawPdfs.length > 1 ? `Вложение ${genericIdx}` : "Вложение",
      u,
    );
  }

  return {
    rejectionReason,
    submittedAtLabel,
    imageUrls,
    documentLinks,
    noDocuments: false,
  };
}

function toFiniteNumber(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

const ADDRESS_PENDING_LABEL = "Определяем адрес…";
const ADDRESS_UNKNOWN_LABEL = "Точка на карте";

/** The cook stores only coordinates; the readable address comes from `/geo/reverse`. */
function cookAddressFrom(item: Record<string, unknown>): {
  addressLabel: string;
  mapsUrl: string;
  lat: number | null;
  lng: number | null;
} {
  const lat = toFiniteNumber(item.latitude ?? item.lat);
  const lng = toFiniteNumber(item.longitude ?? item.lng ?? item.lon);
  if (lat === null || lng === null) {
    return { addressLabel: "", mapsUrl: "", lat: null, lng: null };
  }
  return {
    addressLabel: ADDRESS_PENDING_LABEL,
    // 2GIS takes longitude first.
    mapsUrl: `https://2gis.kz/almaty/geo/${lng}%2C${lat}`,
    lat,
    lng,
  };
}

function userLabelFrom(user: unknown): string {
  if (user == null || typeof user !== "object") return "";
  const u = user as Record<string, unknown>;
  const fn = typeof u.firstName === "string" ? u.firstName.trim() : "";
  const ln = typeof u.lastName === "string" ? u.lastName.trim() : "";
  const phone = typeof u.phone === "string" ? u.phone.trim() : "";
  const name = [fn, ln].filter(Boolean).join(" ");
  return [name || fn, phone].filter(Boolean).join(" · ");
}

function normalizeCookItem(
  item: Record<string, unknown>,
  apiOrigin: string,
): VerificationView {
  const cookId = firstString(item, ["cookId", "id"]) || "—";
  const verificationStatus =
    firstString(item, ["verificationStatus", "status", "state"]) || "—";
  const businessName =
    firstString(item, ["businessName", "business_name", "name"]) || "—";

  const docs = item.documents ?? item.document;
  const extracted = extractFromDocuments(docs, apiOrigin);

  const topRejection = firstString(item, [
    "rejectionReason",
    "rejectReason",
    "verificationRejectionReason",
  ]);

  const { addressLabel, mapsUrl, lat, lng } = cookAddressFrom(item);

  return {
    cookId,
    verificationStatus,
    businessName,
    userLabel: userLabelFrom(item.user),
    addressLabel,
    mapsUrl,
    lat,
    lng,
    rejectionReason: extracted.rejectionReason || topRejection,
    submittedAtLabel: extracted.submittedAtLabel,
    imageUrls: extracted.imageUrls,
    documentLinks: extracted.documentLinks,
    noDocuments: extracted.noDocuments,
  };
}

function parseListMeta(meta: unknown): ListMeta | null {
  if (meta == null || typeof meta !== "object") return null;
  const m = meta as Record<string, unknown>;
  const page = typeof m.page === "number" ? m.page : Number(m.page);
  const limit = typeof m.limit === "number" ? m.limit : Number(m.limit);
  const total = typeof m.total === "number" ? m.total : Number(m.total);
  const totalPages =
    typeof m.totalPages === "number" ? m.totalPages : Number(m.totalPages);
  if (!Number.isFinite(page) || !Number.isFinite(total)) return null;
  return {
    page: Number.isFinite(page) ? page : 1,
    limit: Number.isFinite(limit) ? limit : 20,
    total: Number.isFinite(total) ? total : 0,
    totalPages: Number.isFinite(totalPages) ? totalPages : 1,
  };
}

function cooksFromResponse(
  raw: unknown,
  apiOrigin: string,
): VerificationView[] {
  const data = unwrapData<Record<string, unknown>>(raw) ?? {};
  const items = data.items;
  if (Array.isArray(items)) {
    return items
      .filter(
        (x): x is Record<string, unknown> =>
          typeof x === "object" && x !== null,
      )
      .map((row) => normalizeCookItem(row, apiOrigin));
  }
  return [normalizeCookItem(data, apiOrigin)];
}

function listMetaFromResponse(raw: unknown): ListMeta | null {
  const data = unwrapData<Record<string, unknown>>(raw) ?? {};
  return parseListMeta(data.meta);
}

const { accessToken, user, logout } = useAuth();
const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();
const verificationUrl = computed(
  () => `${base.value}/api/v1/crm/cooks/verifications`,
);
const updateVerificationStatusUrl = (cookId: string) =>
  `${verificationUrl.value}/${encodeURIComponent(cookId)}/status`;

const cooks = ref<VerificationView[]>([]);
const listMeta = ref<ListMeta | null>(null);
const listPending = ref(true);
const listError = ref("");
const updatePending = ref(false);
const updateError = ref("");

const isStatusModalOpen = ref(false);
const targetCook = ref<VerificationView | null>(null);
const nextStatus = ref<VerificationStatus>(VerificationStatus.PENDING);
const rejectionReasonInput = ref("");

function openStatusModal(cook: VerificationView) {
  targetCook.value = cook;
  nextStatus.value = VERIFICATION_STATUS_OPTIONS.includes(
    cook.verificationStatus as VerificationStatus,
  )
    ? (cook.verificationStatus as VerificationStatus)
    : VerificationStatus.PENDING;
  rejectionReasonInput.value = cook.rejectionReason || "";
  updateError.value = "";
  isStatusModalOpen.value = true;
}

function closeStatusModal() {
  isStatusModalOpen.value = false;
  targetCook.value = null;
  updateError.value = "";
}

async function saveVerificationStatus() {
  if (!targetCook.value || !accessToken.value) {
    updateError.value = "Вы не авторизованы.";
    return;
  }

  updatePending.value = true;
  updateError.value = "";
  try {
    const payload: Record<string, string> = {
      status: nextStatus.value,
    };
    if (nextStatus.value === VerificationStatus.REJECTED) {
      payload.rejectionReason = rejectionReasonInput.value.trim();
    }

    await fetchWithAuthRetry(
      updateVerificationStatusUrl(targetCook.value.cookId),
      {
        method: "PATCH",
        body: payload,
      },
    );

    targetCook.value.verificationStatus = nextStatus.value;
    if (nextStatus.value === VerificationStatus.REJECTED) {
      targetCook.value.rejectionReason = rejectionReasonInput.value.trim();
    } else {
      targetCook.value.rejectionReason = "";
    }
  } catch (e) {
    updateError.value = errMessage(e);
  } finally {
    updatePending.value = false;
    closeStatusModal();
  }
}

const addressCache = new Map<string, string>();

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const key = `${lat},${lng}`;
  const cached = addressCache.get(key);
  if (cached) return cached;
  try {
    const raw = await $fetch<unknown>(`${base.value}/api/v1/geo/reverse`, {
      query: { lat, lng, lang: "ru" },
    });
    const name = unwrapData<Record<string, unknown>>(raw)?.displayName;
    if (typeof name === "string" && name.trim()) {
      addressCache.set(key, name.trim());
      return name.trim();
    }
  } catch {
    // Geocoder down: fall through to the generic label, the map link still works.
  }
  return ADDRESS_UNKNOWN_LABEL;
}

/** One request at a time to stay inside the geocoder's rate limit. */
async function resolveAddresses(list: VerificationView[]) {
  for (const cook of list) {
    if (cook.lat === null || cook.lng === null) continue;
    cook.addressLabel = await reverseGeocode(cook.lat, cook.lng);
  }
}

async function loadVerification() {
  listError.value = "";
  listPending.value = true;
  try {
    if (!accessToken.value) {
      listError.value = "Вы не авторизованы.";
      return;
    }
    const res = await fetchWithAuthRetry<unknown>(verificationUrl.value);
    cooks.value = cooksFromResponse(res, base.value);
    listMeta.value = listMetaFromResponse(res);
    void resolveAddresses(cooks.value);
  } catch (e) {
    listError.value = errMessage(e);
    cooks.value = [];
    listMeta.value = null;
  } finally {
    listPending.value = false;
  }
}

onMounted(() => {
  loadVerification();
});
</script>

<template>
  <div
    class="rounded-t-3xl min-h-[calc(100vh-3.25rem)] bg-white px-4 py-6 pb-12 font-sans text-neutral-900 sm:px-6 md:px-8">
    <header class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-900">
          Верификация поваров
        </h1>
        <!-- <p class="mt-1 text-sm text-neutral-500">
          Вход выполнен как
          {{ user?.firstName ?? "…" }}
          <span v-if="user?.role" class="text-neutral-400">({{ user.role }})</span>
        </p> -->
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button"
          class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
          :disabled="listPending" @click="loadVerification">
          Обновить
        </button>
        <button type="button"
          class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
          @click="logout">
          Выйти
        </button>
      </div>
    </header>

    <div v-if="listPending" class="text-neutral-500">Загрузка верификации…</div>
    <div v-else-if="listError" class="text-red-600">
      {{ listError }}
      <button type="button"
        class="ml-2 cursor-pointer text-primary underline decoration-primary/40 underline-offset-2 hover:text-primary/90"
        @click="loadVerification">
        Повторить
      </button>
    </div>
    <template v-else>
      <p v-if="listMeta" class="mb-6 text-sm text-neutral-500">
        {{ listMeta.total }} {{ listMeta.total === 1 ? "повар" : listMeta.total >= 2 && listMeta.total <= 4 ? "повара"
          : "поваров" }} <span v-if="listMeta.totalPages > 1">
          · страница {{ listMeta.page }} из {{ listMeta.totalPages }}
          </span>
      </p>

      <p v-if="!cooks.length" class="text-sm text-neutral-500">
        Нет записей для верификации.
      </p>

      <div v-else class="space-y-10">
        <article v-for="cook in cooks" :key="cook.cookId"
          class="rounded-xl border border-neutral-200 bg-white shadow-sm">
          <div class="border-b border-neutral-200 bg-neutral-50/90 px-4 py-4 sm:px-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 class="text-lg font-semibold text-neutral-900">
                  {{ cook.businessName }}
                </h2>
                <p v-if="cook.userLabel" class="mt-1 text-sm text-neutral-600">
                  {{ cook.userLabel }}
                </p>
                <dl v-if="cook.addressLabel" class="mt-2 m-0 text-sm">
                  <dt class="inline text-neutral-500">Адрес кухни:</dt>
                  <dd class="inline m-0 ml-1 text-neutral-900">
                    <a v-if="cook.mapsUrl" :href="cook.mapsUrl" target="_blank" rel="noopener noreferrer"
                      class="text-primary no-underline hover:underline">
                      {{ cook.addressLabel }}
                    </a>
                    <span v-else>{{ cook.addressLabel }}</span>
                  </dd>
                </dl>
                <p v-else class="mt-2 mb-0 text-sm text-neutral-500">
                  Адрес кухни не указан
                </p>
                <p class="mt-1 font-mono text-xs text-neutral-400">
                  {{ cook.cookId }}
                </p>
              </div>
              <span
                class="inline-flex shrink-0 rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-neutral-800">
                {{ formatVerificationStatusLabel(cook.verificationStatus) }}
              </span>
            </div>
            <div class="mt-3">
              <button type="button"
                class="cursor-pointer rounded-lg border border-primary bg-primary px-3 py-1.5 text-sm font-medium text-white transition hover:bg-primary/90"
                @click="openStatusModal(cook)">
                Изменить статус
              </button>
            </div>
            <dl v-if="cook.submittedAtLabel" class="mt-3 m-0 text-sm">
              <dt class="inline text-neutral-500">Подано:</dt>
              <dd class="inline m-0 ml-1 text-neutral-900">
                {{ cook.submittedAtLabel }}
              </dd>
            </dl>
            <p v-if="cook.rejectionReason" class="mt-3 mb-0 border-t border-neutral-200/80 pt-3 text-sm text-red-700">
              <span class="font-medium">Причина отклонения:</span>
              {{ cook.rejectionReason }}
            </p>
            <p v-if="cook.noDocuments" class="mt-3 mb-0 text-sm text-neutral-600">
              Документы для этого повара не поданы.
            </p>
          </div>

          <div class="px-4 py-5 sm:px-5">
            <div v-if="
              !cook.noDocuments &&
              !cook.imageUrls.length &&
              !cook.documentLinks.length
            " class="text-sm text-neutral-500">
              Объект documents присутствует, но фото кухни или URL файлов не найдены.
            </div>

            <template v-else-if="!cook.noDocuments">
              <h3 v-if="cook.imageUrls.length" class="mb-3 text-base font-semibold text-neutral-900">
                Фото кухни
              </h3>
              <ul v-if="cook.imageUrls.length"
                class="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                <li v-for="(url, index) in cook.imageUrls" :key="cook.cookId + url + index"
                  class="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
                  <a :href="url" target="_blank" rel="noopener noreferrer" class="block aspect-square">
                    <img :src="url" :alt="`Фото кухни ${index + 1}`" class="h-full w-full object-cover"
                      loading="lazy" />
                  </a>
                </li>
              </ul>

              <h3 v-if="cook.documentLinks.length" class="mb-3 text-base font-semibold text-neutral-900">
                Документы
              </h3>
              <ul v-if="cook.documentLinks.length" class="m-0 list-none space-y-2 p-0">
                <li v-for="(doc, index) in cook.documentLinks" :key="doc.url + index"
                  class="rounded-lg border border-neutral-200 bg-neutral-50/50 px-4 py-3 text-sm">
                  <a :href="doc.url" target="_blank" rel="noopener noreferrer"
                    class="font-medium text-primary no-underline hover:underline">
                    Открыть {{ doc.label }}
                  </a>
                  <p class="mt-1 mb-0 truncate font-mono text-xs text-neutral-500" :title="doc.url">
                    {{ doc.url }}
                  </p>
                </li>
              </ul>
            </template>
          </div>
        </article>
      </div>
    </template>

    <div v-if="isStatusModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 px-4"
      role="dialog" aria-modal="true" @click.self="closeStatusModal">
      <div class="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 class="text-lg font-semibold text-neutral-900">
          Изменить статус верификации
        </h2>
        <p v-if="targetCook" class="mt-1 text-sm text-neutral-600">
          {{ targetCook.businessName }} · {{ targetCook.cookId }}
        </p>

        <UiSelect v-model="nextStatus" label="Новый статус" class="mt-4" :disabled="updatePending"
          :options="VERIFICATION_STATUS_OPTIONS.map((s) => ({ value: s, label: formatVerificationStatusLabel(s), dot: CRM_VERIFICATION_STATUS_DOT[s] }))" />

        <div v-if="nextStatus === VerificationStatus.REJECTED" class="mt-4">
          <label for="rejectionReason" class="block text-sm font-medium text-neutral-700">
            Причина отклонения
          </label>
          <textarea id="rejectionReason" v-model="rejectionReasonInput" rows="3"
            class="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-primary focus:outline-none"
            placeholder="Укажите причину" :disabled="updatePending" />
        </div>

        <p v-if="updateError" class="mt-3 text-sm text-red-600">
          {{ updateError }}
        </p>

        <div class="mt-5 flex justify-end gap-2">
          <button type="button"
            class="cursor-pointer rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="updatePending" @click="closeStatusModal">
            Отмена
          </button>
          <button type="button"
            class="cursor-pointer rounded-lg border border-primary bg-primary px-3 py-1.5 text-sm font-medium text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="updatePending ||
              (nextStatus === VerificationStatus.REJECTED &&
                !rejectionReasonInput.trim())
              " @click="saveVerificationStatus">
            {{ updatePending ? "Сохранение…" : "Сохранить" }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
