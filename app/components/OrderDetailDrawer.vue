<script setup lang="ts">
import { message } from "ant-design-vue";
import {
  formatOrderStatusLabel,
  isOrderRollback,
  nextOrderStatuses,
  type OrderStatus,
} from "~/constants/orderStatuses";
import {
  formatPaymentStatusLabel,
  isPaymentRollback,
  nextPaymentStatuses,
  type PaymentStatus,
} from "~/constants/paymentStatuses";

const props = defineProps<{
  open: boolean;
  orderId: string | null;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  changed: [];
}>();

type Rec = Record<string, unknown>;

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const order = ref<Rec | null>(null);
const loading = ref(false);
const loadError = ref("");
const busy = ref<"" | "paid" | "cancel" | "edit" | "status" | "payment">("");
const recipientPhone = ref<string | null>(null);

const mode = ref<"view" | "edit">("view");
const cancelOpen = ref(false);
const cancelReason = ref("");
const statusDraft = ref<OrderStatus | undefined>(undefined);
const paymentDraft = ref<PaymentStatus | undefined>(undefined);

const form = reactive({
  deliveryAddress: "",
  entrance: "",
  intercom: "",
  floor: "",
  apartment: "",
  contactPhone: "",
  deliveryFee: 0 as number | undefined,
  discountAmount: 0 as number | undefined,
  preparationTimeMinutes: undefined as number | undefined,
});

const drawerOpen = computed({
  get: () => props.open,
  set: (v: boolean) => emit("update:open", v),
});

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}
function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

const orderUrl = computed(() =>
  props.orderId ? `${base.value}/api/v1/crm/orders/${encodeURIComponent(props.orderId)}` : "",
);

async function load() {
  if (!props.orderId) return;
  loading.value = true;
  loadError.value = "";
  try {
    const res = await fetchWithAuthRetry<unknown>(orderUrl.value);
    order.value = crmUnwrap<Rec>(res);
    statusDraft.value = undefined;
    paymentDraft.value = undefined;
  } catch (e) {
    loadError.value = crmError(e, "Не удалось загрузить заказ.");
    order.value = null;
  } finally {
    loading.value = false;
  }
}

async function loadRecipientPhone() {
  if (recipientPhone.value !== null) return;
  try {
    const res = await fetchWithAuthRetry<unknown>(
      `${base.value}/api/v1/crm/orders/payment-instructions`,
    );
    recipientPhone.value = str(crmUnwrap<Rec>(res)?.recipientPhone);
  } catch {
    recipientPhone.value = "";
  }
}

watch(
  () => [props.open, props.orderId] as const,
  ([open]) => {
    if (!open) return;
    mode.value = "view";
    order.value = null;
    void load();
    void loadRecipientPhone();
  },
  { immediate: true },
);

/* ---------- derived view ---------- */

const status = computed(() => str(order.value?.status));
const paymentStatus = computed(() => str(order.value?.paymentStatus));
const isAwaitingPayment = computed(
  () =>
    status.value === "AWAITING_PAYMENT" &&
    (paymentStatus.value === "PENDING" || paymentStatus.value === "PROCESSING"),
);
const isCancelled = computed(() => status.value === "CANCELLED");
/** What the admin should know before cancelling at this stage. */
const cancelWarning = computed(() => {
  const parts: string[] = [];
  if (status.value === "DELIVERED" || status.value === "CONFIRMED") parts.push("Заказ уже доставлен.");
  if (paymentStatus.value === "COMPLETED") {
    parts.push(
      "Клиент уже оплатил. Отмена не возвращает деньги: переведите их клиенту и поставьте статус оплаты «Возвращён».",
    );
  }
  return parts.join(" ");
});

const receipt = computed(() => {
  const o = order.value;
  if (!o) return null;
  const url =
    crmAssetUrl(base.value, o.paymentReceiptPath) || crmAssetUrl(base.value, o.checkoutPhotoPath);
  if (!url) return null;
  return {
    url,
    isPdf: crmIsPdf(url),
    uploadedAt: o.paymentReceiptUploadedAt ? crmDate(o.paymentReceiptUploadedAt) : "",
  };
});

const receiptCheck = computed(() => asReceiptCheck(order.value?.receiptCheck));
// Only a receipt uploaded since this feature (it has a hash) and in the last few minutes is still being read.
const receiptCheckPending = computed(() => {
  const o = order.value;
  if (!isAwaitingPayment.value || !o?.receiptHash || receiptCheck.value) return false;
  const uploaded = Date.parse(String(o.paymentReceiptUploadedAt ?? ""));
  return Number.isFinite(uploaded) && Date.now() - uploaded < 3 * 60_000;
});
const payAmount = computed(() => num(order.value?.payAmount) ?? num(order.value?.totalAmount));

// The check runs in the background after upload: fetch only its result every 5 s for up to a minute,
// so the operator's unsaved choices in the drawer stay as they are.
let pollRun = 0;
let pendingTimer: ReturnType<typeof setTimeout> | undefined;
function stopCheckPoll() {
  pollRun += 1;
  clearTimeout(pendingTimer);
}
watch(receiptCheckPending, (pending) => {
  stopCheckPoll();
  if (!pending) return;
  const run = pollRun;
  const orderId = props.orderId;
  let polls = 0;
  const again = () => {
    if (run !== pollRun || polls++ >= 12) return;
    pendingTimer = setTimeout(async () => {
      try {
        const fresh = crmUnwrap<Rec>(await fetchWithAuthRetry<unknown>(orderUrl.value));
        if (run !== pollRun || props.orderId !== orderId || !order.value) return;
        if (fresh?.receiptCheck) order.value = { ...order.value, receiptCheck: fresh.receiptCheck };
      } catch {
        // try again on the next tick
      }
      again();
    }, 5000);
  };
  again();
});
watch(() => [props.open, props.orderId], stopCheckPoll);
onBeforeUnmount(stopCheckPoll);

const customer = computed(() => {
  const o = order.value ?? {};
  const u = (o.user ?? null) as Rec | null;
  const phone = str(o.contactPhone) || str(u?.phone);
  return { name: crmFullName(u) || "—", phone };
});

const cook = computed(() => {
  const c = (order.value?.cook ?? null) as Rec | null;
  const u = (c?.user ?? null) as Rec | null;
  return {
    name: str(c?.businessName) || crmFullName(u) || "—",
    person: crmFullName(u),
    phone: str(u?.phone),
    point: crmGeoPoint(c?.latitude, c?.longitude),
  };
});

/* ---------- point A (cook) and point B (delivery) ---------- */

// The cook profile stores only map coordinates, so the street address is looked up
// with the API's geocoder (the same one the app uses for the map pin).
const reverseCache = new Map<string, string>();
const cookAddress = ref("");
const cookAddressLoading = ref(false);

async function loadCookAddress() {
  const p = cook.value.point;
  cookAddress.value = "";
  if (!p) return;
  const key = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
  const hit = reverseCache.get(key);
  if (hit !== undefined) {
    cookAddress.value = hit;
    return;
  }
  cookAddressLoading.value = true;
  try {
    const res = await $fetch<unknown>(`${base.value}/api/v1/geo/reverse`, {
      query: { lat: p.lat, lng: p.lng, lang: "ru" },
    });
    const name = str(crmUnwrap<Rec>(res)?.displayName);
    reverseCache.set(key, name);
    const now = cook.value.point;
    if (now && `${now.lat.toFixed(5)},${now.lng.toFixed(5)}` === key) cookAddress.value = name;
  } catch {
    // Leave it empty: the card still links to the pin in 2GIS.
  } finally {
    cookAddressLoading.value = false;
  }
}
watch(() => cook.value.point, () => void loadCookAddress());

const pointA = computed(() => {
  const p = cook.value.point;
  return {
    address: cookAddress.value,
    url: crm2gisUrl(p, cookAddress.value),
    coords: p ? `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}` : "",
  };
});

const pointB = computed(() => {
  const o = order.value ?? {};
  const address = str(o.deliveryAddress);
  const p = crmGeoPoint(o.deliveryLatitude, o.deliveryLongitude);
  return { address, point: p, url: crm2gisUrl(p, address) };
});

/** What the copy icon puts on the clipboard: the address line, plus entrance/floor/apartment for B. */
const pointACopy = computed(() => pointA.value.address || pointA.value.coords);
const pointBCopy = computed(() => {
  const o = order.value ?? {};
  const extra = [
    ["подъезд", str(o.entrance)],
    ["этаж", str(o.floor)],
    ["кв.", str(o.apartment)],
    ["домофон", str(o.intercom)],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k} ${v}`);
  return [pointB.value.address, ...extra].filter(Boolean).join(", ");
});

const routeUrl = computed(() =>
  cook.value.point && pointB.value.point ? crm2gisRouteUrl(cook.value.point, pointB.value.point) : "",
);

const addressDetails = computed(() => {
  const o = order.value ?? {};
  return [
    ["Подъезд", str(o.entrance)],
    ["Этаж", str(o.floor)],
    ["Кв.", str(o.apartment)],
    ["Домофон", str(o.intercom)],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k} ${v}`)
    .join(" · ");
});

const lines = computed(() => {
  const raw = order.value?.items;
  if (!Array.isArray(raw)) return [];
  return raw.map((l: Rec, i) => {
    const dish = (l.dish ?? null) as Rec | null;
    const qty = num(l.quantity) ?? 1;
    const price = num(l.price) ?? num(dish?.price) ?? 0;
    const perDish = Math.max(1, num(dish?.portionCount) ?? 1);
    const cookingMin = Math.max(0, num(dish?.cookingTime) ?? 0);
    return {
      key: String(l.id ?? i),
      name: str(l.name) || str(dish?.name) || "—",
      qty,
      sum: price * qty,
      perDish,
      portions: perDish * qty,
      cookingMin,
      isLong: str(dish?.preparationType) === "LONG",
    };
  });
});

function lineInfo(l: (typeof lines.value)[number]): string {
  const parts: string[] = [];
  const portions = `${l.portions} ${crmPlural(l.portions, ["порция", "порции", "порций"])}`;
  parts.push(l.perDish > 1 ? `${portions} (${l.qty} × ${l.perDish})` : portions);
  if (l.cookingMin) parts.push(`готовка ${crmMinutes(l.cookingMin)}`);
  if (l.isLong) parts.push("долгое приготовление");
  return parts.join(" · ");
}

const totalDishes = computed(() => lines.value.reduce((s, l) => s + l.qty, 0));

/* ---------- when the food is ready ---------- */

const readiness = computed(() => {
  const o = order.value;
  if (!o) return null;
  const s = status.value;
  const fromDishes = lines.value.reduce((m, l) => Math.max(m, l.cookingMin), 0);
  const prep = o.preparationTimeMinutes == null ? null : num(o.preparationTimeMinutes);
  const startedMs = Date.parse(String(o.cookingStartedAt ?? ""));
  const readyMs = Date.parse(String(o.readyAt ?? ""));
  const rows: Array<{ label: string; value: string; tone?: "warn" | "ok" }> = [];

  if (Number.isFinite(startedMs)) rows.push({ label: "Повар начал готовить", value: crmDate(o.cookingStartedAt) });
  if (prep != null) rows.push({ label: "Время готовки (указал повар)", value: crmMinutes(prep) });

  if (Number.isFinite(readyMs)) {
    rows.push({ label: "Готово", value: crmDate(o.readyAt), tone: "ok" });
  } else if (Number.isFinite(startedMs) && prep != null && s !== "CANCELLED") {
    const etaMs = startedMs + prep * 60_000;
    const late = Math.floor((Date.now() - etaMs) / 60_000);
    rows.push({
      label: "Будет готово примерно",
      value: crmDate(new Date(etaMs).toISOString()) + (late > 0 ? ` · опаздывает на ${crmMinutes(late)}` : ""),
      tone: late > 0 ? "warn" : undefined,
    });
  } else if (fromDishes && s !== "CANCELLED") {
    rows.push({
      label: "Оценка по блюдам",
      value: `~${crmMinutes(fromDishes)} после того, как повар примет заказ`,
    });
  }
  return rows.length ? rows : null;
});

const money = computed(() => {
  const o = order.value ?? {};
  return {
    total: num(o.totalAmount),
    delivery: num(o.deliveryFee) ?? 0,
    discount: num(o.discountAmount) ?? 0,
    commission: num(o.commission),
    commissionPercent: num(o.commissionPercent),
    payout: num(o.cookPayout),
  };
});

/** Total while editing: dishes + delivery − discount, the same rule the server applies on save. */
const editTotal = computed(() => {
  if (!lines.value.length) return num(order.value?.totalAmount) ?? 0;
  const dishes = lines.value.reduce((sum, l) => sum + l.sum, 0);
  const delivery = Math.max(0, Math.round(form.deliveryFee ?? 0));
  const discount = Math.max(0, Math.round(form.discountAmount ?? 0));
  return Math.max(0, dishes + delivery - discount);
});

// Only the statuses reachable from the current one (the API enforces the same map):
// one step forward, or back to an earlier step to fix a mistake (marked "↩ вернуть").
const ROLLBACK_SUFFIX = " · ↩ вернуть";
const statusOptions = computed(() => {
  // A cancelled order can be restored only while its payment still stands.
  if (status.value === "CANCELLED" && paymentStatus.value !== "COMPLETED") return [];
  return nextOrderStatuses(status.value).map((s) => ({
    value: s,
    label: formatOrderStatusLabel(s) + (isOrderRollback(status.value, s) ? ROLLBACK_SUFFIX : ""),
    dot: CRM_ORDER_STATUS_DOT[s],
  }));
});
const paymentOptions = computed(() =>
  nextPaymentStatuses(paymentStatus.value, status.value).map((s) => ({
    value: s,
    label: formatPaymentStatusLabel(s) + (isPaymentRollback(paymentStatus.value, s) ? ROLLBACK_SUFFIX : ""),
    dot: CRM_PAYMENT_STATUS_DOT[s],
  })),
);

/** Going back is asked once more, so a misclick does not undo progress. */
const statusRollback = computed(
  () => !!statusDraft.value && isOrderRollback(status.value, statusDraft.value),
);
const statusRollbackTitle = computed(() => {
  if (!statusDraft.value) return "";
  const from = formatOrderStatusLabel(status.value);
  const to = formatOrderStatusLabel(statusDraft.value);
  return status.value === "CANCELLED"
    ? `Восстановить отменённый заказ в статус «${to}»?`
    : `Вернуть заказ назад: «${from}» → «${to}»?`;
});
const paymentRollback = computed(
  () => !!paymentDraft.value && isPaymentRollback(paymentStatus.value, paymentDraft.value),
);
const paymentRollbackTitle = computed(() => {
  if (!paymentDraft.value) return "";
  const from = formatPaymentStatusLabel(paymentStatus.value);
  const to = formatPaymentStatusLabel(paymentDraft.value);
  return `Вернуть статус оплаты: «${from}» → «${to}»?`;
});
const paymentRollbackDescription = computed(() =>
  paymentStatus.value === "COMPLETED" && status.value !== "CANCELLED"
    ? "Заказ снова будет ждать оплату. Если чека нет, через время на оплату он отменится сам."
    : undefined,
);

/* ---------- actions ---------- */

async function run(kind: typeof busy.value, fn: () => Promise<unknown>, ok: string) {
  busy.value = kind;
  try {
    await fn();
    message.success(ok);
    emit("changed");
    await load();
    return true;
  } catch (e) {
    message.error(crmError(e));
    return false;
  } finally {
    busy.value = "";
  }
}

function markPaid() {
  void run(
    "paid",
    () => fetchWithAuthRetry(`${orderUrl.value}/mark-paid`, { method: "POST" }),
    "Оплата подтверждена, заказ ушёл повару",
  );
}

function openCancel() {
  cancelReason.value = "";
  cancelOpen.value = true;
}

async function confirmCancel() {
  const reason = cancelReason.value.trim();
  if (!reason) {
    message.warning("Укажите причину отмены");
    return;
  }
  const ok = await run(
    "cancel",
    () =>
      fetchWithAuthRetry(`${orderUrl.value}/cancel`, {
        method: "POST",
        body: { rejectionReason: reason },
      }),
    "Заказ отменён",
  );
  if (ok) cancelOpen.value = false;
}

function saveStatus() {
  if (!statusDraft.value) return;
  const next = statusDraft.value;
  void run(
    "status",
    () => fetchWithAuthRetry(`${orderUrl.value}/status`, { method: "POST", body: { status: next } }),
    "Статус обновлён",
  );
}

function savePayment() {
  if (!paymentDraft.value) return;
  const next = paymentDraft.value;
  void run(
    "payment",
    () =>
      fetchWithAuthRetry(`${orderUrl.value}/payment-status`, {
        method: "POST",
        body: { paymentStatus: next },
      }),
    "Статус оплаты обновлён",
  );
}

function startEdit() {
  const o = order.value ?? {};
  form.deliveryAddress = str(o.deliveryAddress);
  form.entrance = str(o.entrance);
  form.intercom = str(o.intercom);
  form.floor = str(o.floor);
  form.apartment = str(o.apartment);
  form.contactPhone = str(o.contactPhone);
  form.deliveryFee = num(o.deliveryFee) ?? 0;
  form.discountAmount = num(o.discountAmount) ?? 0;
  form.preparationTimeMinutes = num(o.preparationTimeMinutes) ?? undefined;
  mode.value = "edit";
}

async function saveEdit() {
  if (!form.deliveryAddress.trim()) {
    message.warning("Адрес доставки не может быть пустым");
    return;
  }
  const body: Rec = {
    deliveryAddress: form.deliveryAddress.trim(),
    entrance: form.entrance.trim(),
    intercom: form.intercom.trim(),
    floor: form.floor.trim(),
    apartment: form.apartment.trim(),
    contactPhone: form.contactPhone.trim(),
    deliveryFee: Math.max(0, Math.round(form.deliveryFee ?? 0)),
    discountAmount: Math.max(0, Math.round(form.discountAmount ?? 0)),
    totalAmount: editTotal.value,
  };
  if (form.preparationTimeMinutes != null) {
    body.preparationTimeMinutes = Math.max(0, Math.round(form.preparationTimeMinutes));
  }
  const ok = await run(
    "edit",
    () => fetchWithAuthRetry(orderUrl.value, { method: "PATCH", body }),
    "Заказ сохранён",
  );
  if (ok) mode.value = "view";
}
</script>

<template>
  <a-drawer v-model:open="drawerOpen" placement="right" width="min(560px, 100vw)" :body-style="{ padding: '16px' }"
    destroy-on-close>
    <template #title>
      <span v-if="order">Заказ №{{ order.orderNumber }}</span>
      <span v-else>Заказ</span>
    </template>

    <div v-if="loading && !order" class="flex justify-center py-16">
      <a-spin />
    </div>
    <a-alert v-else-if="loadError" type="error" :message="loadError" show-icon />

    <div v-else-if="order" class="flex flex-col gap-4 text-sm">
      <!-- Summary -->
      <section class="flex flex-wrap items-center gap-2">
        <OrderStatusTag :status="status" />
        <PaymentStatusTag :status="paymentStatus" />
        <span class="ml-auto text-lg font-semibold">{{ crmMoney(money.total) }}</span>
        <p class="m-0 w-full text-xs text-neutral-500">Создан {{ crmDate(order.createdAt) }}</p>
        <p v-if="status === 'CANCELLED' && order.rejectionReason"
          class="m-0 w-full rounded-lg bg-red-50 px-3 py-2 text-red-700">
          Причина отмены: {{ order.rejectionReason }}
        </p>
      </section>

      <!-- Payment check -->
      <section v-if="isAwaitingPayment || receipt" class="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
        <h3 class="mb-2 text-sm font-semibold">Проверка оплаты</h3>
        <p v-if="isAwaitingPayment && recipientPhone" class="mb-2 text-neutral-700">
          Перевод на номер <a :href="crmTel(recipientPhone)" class="font-medium">{{ recipientPhone }}</a>,
          сумма <b>{{ crmMoney(payAmount) }}</b>
          <span v-if="payAmount !== money.total" class="text-neutral-500">
            (итого {{ crmMoney(money.total) }}, скидка {{ crmMoney((money.total ?? 0) - (payAmount ?? 0)) }} — чтобы сумма не повторялась)
          </span>
        </p>
        <p v-else-if="isAwaitingPayment && payAmount !== money.total" class="mb-2 text-neutral-700">
          Ищите в Kaspi Pay сумму <b>{{ crmMoney(payAmount) }}</b> (итого {{ crmMoney(money.total) }})
        </p>
        <p v-if="isAwaitingPayment && isReviewOverdue(order.receiptReviewDueAt)"
          class="mb-2 rounded-md bg-red-50 px-2 py-1.5 text-red-700">
          Чек ждёт проверки дольше срока ({{ overdueMinutes(order.receiptReviewDueAt) }} мин сверх). Клиент ждёт.
        </p>
        <div v-if="receipt">
          <a-image v-if="!receipt.isPdf" :src="receipt.url" :width="180" class="rounded-lg" />
          <a v-else :href="receipt.url" target="_blank" rel="noopener"
            class="inline-flex items-center gap-1 font-medium">Открыть чек (PDF)</a>
          <p v-if="receipt.uploadedAt" class="m-0 mt-1 text-xs text-neutral-500">Загружен {{ receipt.uploadedAt }}</p>
          <ReceiptCheckPanel v-if="receiptCheck || receiptCheckPending" :check="receiptCheck"
            :pending="receiptCheckPending" />
        </div>
        <p v-else class="m-0 text-neutral-500">Клиент ещё не прикрепил чек.</p>

        <div v-if="isAwaitingPayment" class="mt-3 flex flex-wrap gap-2">
          <a-popconfirm title="Деньги пришли? Заказ уйдёт повару." ok-text="Да, оплачено" cancel-text="Нет"
            @confirm="markPaid">
            <a-button type="primary" :loading="busy === 'paid'" class="flex-1 sm:flex-none">Оплата получена</a-button>
          </a-popconfirm>
          <a-button danger :disabled="!!busy" class="flex-1 sm:flex-none" @click="openCancel">Отменить</a-button>
        </div>
      </section>

      <!-- View mode -->
      <template v-if="mode === 'view'">
        <section class="flex flex-col gap-3">
          <!-- Point A: where the courier picks the food up -->
          <div class="flex gap-3 rounded-xl border border-neutral-200 p-3">
            <span class="route-badge bg-orange-500">А</span>
            <div class="min-w-0 flex-1">
              <p class="m-0 text-xs text-neutral-500">Забрать у повара</p>
              <div class="flex items-start gap-2">
                <a v-if="pointA.url" :href="pointA.url" target="_blank" rel="noopener"
                  class="min-w-0 flex-1 break-words font-medium" title="Открыть в 2GIS">
                  <template v-if="pointA.address">{{ pointA.address }}</template>
                  <template v-else-if="cookAddressLoading">Определяем адрес…</template>
                  <template v-else>Точка на карте ({{ pointA.coords }})</template>
                  <span class="whitespace-nowrap text-xs font-normal"> · 2GIS ↗</span>
                </a>
                <p v-else class="m-0 min-w-0 flex-1 font-medium text-neutral-500">Повар не указал место на карте</p>
                <CopyButton v-if="pointACopy" :text="pointACopy" label="Скопировать адрес повара" />
              </div>
              <p class="m-0 mt-1 text-neutral-700">
                {{ cook.name }}<template v-if="cook.person && cook.person !== cook.name"> · {{ cook.person }}</template>
              </p>
              <a v-if="cook.phone" :href="crmTel(cook.phone)">{{ cook.phone }}</a>
            </div>
          </div>

          <!-- Point B: where the food goes -->
          <div class="flex gap-3 rounded-xl border border-neutral-200 p-3">
            <span class="route-badge bg-emerald-600">Б</span>
            <div class="min-w-0 flex-1">
              <p class="m-0 text-xs text-neutral-500">Доставить клиенту</p>
              <div class="flex items-start gap-2">
                <a v-if="pointB.url" :href="pointB.url" target="_blank" rel="noopener"
                  class="min-w-0 flex-1 break-words font-medium" title="Открыть в 2GIS">
                  {{ pointB.address || "Точка на карте" }}
                  <span class="whitespace-nowrap text-xs font-normal"> · 2GIS ↗</span>
                </a>
                <p v-else class="m-0 min-w-0 flex-1 font-medium">—</p>
                <CopyButton v-if="pointBCopy" :text="pointBCopy" label="Скопировать адрес доставки" />
              </div>
              <p v-if="addressDetails" class="m-0 text-neutral-600">{{ addressDetails }}</p>
              <p v-if="order.courierComment" class="m-0 mt-1 text-neutral-600">«{{ order.courierComment }}»</p>
              <p class="m-0 mt-1 text-neutral-700">{{ customer.name }}</p>
              <a v-if="customer.phone" :href="crmTel(customer.phone)">{{ customer.phone }}</a>
            </div>
          </div>

          <a v-if="routeUrl" :href="routeUrl" target="_blank" rel="noopener"
            class="self-start text-sm font-medium">Маршрут А → Б в 2GIS ↗</a>
        </section>

        <section v-if="readiness" class="rounded-xl border border-neutral-200 p-3">
          <h3 class="mb-1 text-sm font-semibold">Готовность</h3>
          <dl class="m-0 grid grid-cols-1 gap-x-3 sm:grid-cols-[auto,1fr] sm:gap-y-1">
            <template v-for="r in readiness" :key="r.label">
              <dt class="text-neutral-500">{{ r.label }}</dt>
              <dd class="m-0 mb-1.5 sm:mb-0" :class="{ 'font-medium text-red-600': r.tone === 'warn', 'font-medium text-emerald-700': r.tone === 'ok' }">
                {{ r.value }}
              </dd>
            </template>
          </dl>
        </section>

        <section class="rounded-xl border border-neutral-200">
          <ul class="m-0 list-none divide-y divide-neutral-100 p-0">
            <li v-for="l in lines" :key="l.key" class="flex justify-between gap-3 px-3 py-2">
              <span class="min-w-0 break-words">
                {{ l.name }} <span class="text-neutral-500">× {{ l.qty }}</span>
                <span class="block text-xs text-neutral-500">{{ lineInfo(l) }}</span>
              </span>
              <span class="whitespace-nowrap">{{ crmMoney(l.sum) }}</span>
            </li>
            <li v-if="lines.length > 1" class="flex justify-between px-3 py-2 text-neutral-600">
              <span>Всего блюд</span><span>{{ totalDishes }}</span>
            </li>
            <li v-if="money.delivery" class="flex justify-between px-3 py-2 text-neutral-600">
              <span>Доставка</span><span>{{ crmMoney(money.delivery) }}</span>
            </li>
            <li v-if="money.discount" class="flex justify-between px-3 py-2 text-neutral-600">
              <span>Скидка</span><span>−{{ crmMoney(money.discount) }}</span>
            </li>
            <li class="flex justify-between px-3 py-2 font-semibold">
              <span>Итого</span><span>{{ crmMoney(money.total) }}</span>
            </li>
            <li class="flex justify-between px-3 py-2 text-xs text-neutral-500">
              <span>Комиссия{{ money.commissionPercent != null ? ` ${money.commissionPercent}%` : "" }} ·
                повару</span>
              <span>{{ crmMoney(money.commission) }} · {{ crmMoney(money.payout) }}</span>
            </li>
          </ul>
        </section>

        <section v-if="statusOptions.length || paymentOptions.length" class="grid gap-3 sm:grid-cols-2">
          <div v-if="statusOptions.length" class="flex items-end gap-2">
            <UiSelect v-model="statusDraft" label="Статус заказа" :options="statusOptions"
              placeholder="Новый статус" class="flex-1" />
            <div class="contents">
              <a-popconfirm v-if="statusRollback" :title="statusRollbackTitle" ok-text="Да, вернуть"
                cancel-text="Нет" @confirm="saveStatus">
                <a-button class="h-10" :loading="busy === 'status'">OK</a-button>
              </a-popconfirm>
              <a-button v-else class="h-10" :disabled="!statusDraft || statusDraft === status" :loading="busy === 'status'"
                @click="saveStatus">OK</a-button>
            </div>
          </div>
          <div v-if="paymentOptions.length" class="flex items-end gap-2">
            <UiSelect v-model="paymentDraft" label="Статус оплаты" :options="paymentOptions"
              placeholder="Новый статус" class="flex-1" />
            <div class="contents">
              <a-popconfirm v-if="paymentRollback" :title="paymentRollbackTitle"
                :description="paymentRollbackDescription" ok-text="Да, вернуть" cancel-text="Нет"
                @confirm="savePayment">
                <a-button class="h-10" :loading="busy === 'payment'">OK</a-button>
              </a-popconfirm>
              <a-button v-else class="h-10" :disabled="!paymentDraft || paymentDraft === paymentStatus" :loading="busy === 'payment'"
                @click="savePayment">OK</a-button>
            </div>
          </div>
        </section>

        <section class="flex flex-wrap gap-2 border-t border-neutral-100 pt-3">
          <a-button class="flex-1 sm:flex-none" @click="startEdit">Редактировать</a-button>
          <a-button v-if="!isCancelled && !isAwaitingPayment" danger class="flex-1 sm:flex-none" @click="openCancel">
            Отменить заказ
          </a-button>
        </section>
      </template>

      <!-- Edit mode -->
      <a-form v-else layout="vertical" class="crm-compact-form" @submit.prevent="saveEdit">
        <a-form-item label="Адрес доставки" required>
          <a-input v-model:value="form.deliveryAddress" :maxlength="500" />
        </a-form-item>
        <div class="grid grid-cols-2 gap-x-3 sm:grid-cols-4">
          <a-form-item label="Подъезд"><a-input v-model:value="form.entrance" :maxlength="50" /></a-form-item>
          <a-form-item label="Этаж"><a-input v-model:value="form.floor" :maxlength="20" /></a-form-item>
          <a-form-item label="Квартира"><a-input v-model:value="form.apartment" :maxlength="50" /></a-form-item>
          <a-form-item label="Домофон"><a-input v-model:value="form.intercom" :maxlength="50" /></a-form-item>
        </div>
        <a-form-item label="Телефон для связи">
          <a-input v-model:value="form.contactPhone" type="tel" :maxlength="40" />
        </a-form-item>
        <div class="grid grid-cols-2 gap-x-3">
          <a-form-item label="Доставка, ₸"><a-input-number v-model:value="form.deliveryFee" :min="0"
              class="w-full" /></a-form-item>
          <a-form-item label="Скидка, ₸"><a-input-number v-model:value="form.discountAmount" :min="0"
              class="w-full" /></a-form-item>
          <a-form-item label="Итого, ₸ (блюда + доставка − скидка)"><a-input-number :value="editTotal" disabled
              class="w-full" /></a-form-item>
          <a-form-item label="Время готовки, мин"><a-input-number v-model:value="form.preparationTimeMinutes"
              :min="0" class="w-full" /></a-form-item>
        </div>
        <div class="flex gap-2">
          <a-button class="flex-1" @click="mode = 'view'">Назад</a-button>
          <a-button type="primary" html-type="submit" class="flex-1" :loading="busy === 'edit'">Сохранить</a-button>
        </div>
      </a-form>
    </div>

    <a-modal v-model:open="cancelOpen" title="Отменить заказ" ok-text="Отменить заказ" cancel-text="Назад"
      :ok-button-props="{ danger: true, loading: busy === 'cancel' }" @ok="confirmCancel">
      <p class="mb-2 text-sm text-neutral-600">
        Сейчас: «{{ formatOrderStatusLabel(status) }}». Причина обязательна, её увидят клиент и повар.
      </p>
      <a-alert v-if="cancelWarning" type="warning" :message="cancelWarning" show-icon class="mb-3" />
      <a-textarea v-model:value="cancelReason" :rows="3" :maxlength="2000" show-count
        placeholder="Например: оплата не поступила" class="mb-6" />
    </a-modal>
  </a-drawer>
</template>

<style scoped>
.crm-compact-form :deep(.ant-form-item) {
  margin-bottom: 12px;
}
.route-badge {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9999px;
  color: #fff;
  font-weight: 600;
}
</style>
