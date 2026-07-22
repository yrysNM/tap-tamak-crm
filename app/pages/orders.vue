<script setup lang="ts">
import type { ColumnType, TablePaginationConfig } from "ant-design-vue/es/table/interface";
import {
  ORDER_STATUSES,
  formatOrderStatusLabel,
  type OrderForStatusChange,
  type OrderStatus,
} from "~/constants/orderStatuses";
import {
  formatPaymentStatusLabel,
} from "~/constants/paymentStatuses";
import type { OrderForPaymentStatusChange } from "~/constants/paymentStatuses";

type OrderLineItem = {
  key: string;
  name: string;
  quantity: number;
  unitPrice: string;
  subtotal: string;
};

type OrderRow = {
  key: string;
  id: string;
  orderNumber: string;
  status: string;
  rejectionReason: string;
  paymentStatus: string;
  totalAmount: string;
  commission: string;
  cookPayout: string;
  createdAt: string;
  customer: string;
  customerPhone: string;
  deliveryAddress: string;
  cookAddress: string;
  cookMapsUrl: string;
  cook: string;
  cookPhone: string;
  prepTimeSummary: string;
  // prepTimeDelta: string;
  prepTimeDeltaClass: string;
  itemsSummary: string;
  lineItems: OrderLineItem[];
};

type ListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type OrdersResponse = {
  items: OrderRow[];
  meta: ListMeta;
};

const { user, logout } = useAuth();
const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const filters = reactive({
  page: 1,
  limit: 20,
  status: undefined as OrderStatus | undefined,
  listAll: true,
});

const loading = ref(true);
const error = ref("");
const statusModalOpen = ref(false);
const statusModalOrder = ref<OrderForStatusChange | null>(null);
const paymentModalOpen = ref(false);
const paymentModalOrder = ref<OrderForPaymentStatusChange | null>(null);
const data = ref<OrdersResponse>({
  items: [],
  meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
});

const statusSelectOptions = [
  { value: "", label: "Любой статус (с учётом режима списка)" },
  ...ORDER_STATUSES.map((s) => ({ value: s, label: formatOrderStatusLabel(s) })),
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

function formatMoney(value: unknown): string {
  if (value == null || value === "") return "—";
  const n = typeof value === "number" ? value : Number(value);
  if (Number.isFinite(n)) {
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: "KZT",
      maximumFractionDigits: 2,
    }).format(n);
  }
  return String(value);
}

function formatCookingMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "—";
  if (minutes < 60) return `${Math.round(minutes)} мин`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m > 0 ? `${h}ч ${m}мин` : `${h}ч`;
}

function pickPreparationTimeMinutes(item: Record<string, unknown>): number | null {
  const raw = item.preparationTimeMinutes ?? item.preparation_time_minutes;
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

function pickLineCookingMinutes(line: Record<string, unknown>): number | null {
  const dish = line.dish;
  if (dish && typeof dish === "object" && !Array.isArray(dish)) {
    const raw =
      (dish as Record<string, unknown>).cookingTime ??
      (dish as Record<string, unknown>).cooking_time;
    const n = typeof raw === "number" ? raw : Number(raw);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  const direct = line.cookingTime ?? line.cooking_time;
  const n = typeof direct === "number" ? direct : Number(direct);
  if (Number.isFinite(n) && n > 0) return Math.round(n);
  return null;
}

/** Sum of dish cookingTime across order lines (× quantity per line). */
function computeMenuPreparationMinutes(item: Record<string, unknown>): number | null {
  let total = 0;
  let found = false;
  for (const line of readOrderLines(item)) {
    const minutes = pickLineCookingMinutes(line);
    if (minutes == null) continue;
    found = true;
    total += minutes * parseLineQuantity(line);
  }
  return found ? total : null;
}

function formatPrepMinutesShort(minutes: number | null): string {
  if (minutes == null) return "—";
  return formatCookingMinutes(minutes);
}

function parseIsoDate(value: unknown): Date | null {
  if (value == null) return null;
  const d =
    typeof value === "string" || typeof value === "number"
      ? new Date(value)
      : value instanceof Date
        ? value
        : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  return d;
}

function minutesBetween(start: Date, end: Date): number {
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

const ACTIVE_COOKING_STATUSES = new Set(["COOKING", "PREPARING"]);

function computeActualCookingMinutes(
  item: Record<string, unknown>,
  status: string,
): number | null {
  const normalized = status.toUpperCase();
  const started =
    parseIsoDate(item.cookingStartedAt ?? item.cooking_started_at) ??
    (ACTIVE_COOKING_STATUSES.has(normalized)
      ? parseIsoDate(item.updatedAt ?? item.updated_at)
      : null);
  if (!started) return null;

  const ready = parseIsoDate(item.readyAt ?? item.ready_at);
  const end =
    ready ??
    (ACTIVE_COOKING_STATUSES.has(normalized) ? new Date() : null);
  if (!end) return null;

  return minutesBetween(started, end);
}

function formatPrepDelta(delta: number): { label: string; className: string } {
  if (!Number.isFinite(delta)) {
    return { label: "—", className: "text-neutral-400" };
  }
  if (delta === 0) {
    return { label: "Вовремя", className: "text-emerald-600" };
  }
  const sign = delta > 0 ? "+" : "";
  const label = `${sign}${delta} мин`;
  if (delta > 0) {
    return { label, className: "text-red-600" };
  }
  return { label, className: "text-emerald-600" };
}

function buildPrepTimeFields(
  item: Record<string, unknown>,
  status: string,
): Pick<OrderRow, "prepTimeSummary" | "prepTimeDeltaClass"> {
  const cookInputMinutes = pickPreparationTimeMinutes(item);
  const menuMinutes = computeMenuPreparationMinutes(item);
  const prepTimeSummary = `Время готовки: ${formatPrepMinutesShort(cookInputMinutes)}, Время меню: ${formatPrepMinutesShort(menuMinutes)}`;

  const actualMinutes = computeActualCookingMinutes(item, status);
  if (cookInputMinutes == null || actualMinutes == null) {
    return {
      prepTimeSummary,
      // prepTimeDelta: "Δ —",
      prepTimeDeltaClass: "text-neutral-400",
    };
  }

  const { label, className } = formatPrepDelta(
    actualMinutes - cookInputMinutes,
  );
  return {
    prepTimeSummary,
    // prepTimeDelta: `Δ ${label}`,
    prepTimeDeltaClass: className,
  };
}

function formatDate(value: unknown): string {
  if (value == null) return "—";
  const d =
    typeof value === "string" || typeof value === "number"
      ? new Date(value)
      : value instanceof Date
        ? value
        : null;
  if (!d || Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

function readNestedUser(item: Record<string, unknown>): Record<string, unknown> | null {
  const candidates = [
    item.user,
    item.customerUser,
    item.customer,
    item.client,
  ];
  for (const c of candidates) {
    if (c && typeof c === "object" && !Array.isArray(c)) {
      return c as Record<string, unknown>;
    }
  }
  return null;
}

function pickPhone(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  return null;
}

function pickPhoneFromUser(u: Record<string, unknown> | null): string {
  if (!u) return "—";
  return (
    pickPhone(u.phone) ??
    pickPhone(u.phoneNumber) ??
    "—"
  );
}

function pickCustomerPhone(item: Record<string, unknown>): string {
  // const fromUser = pickPhoneFromUser(readNestedUser(item));
  // if (fromUser !== "—") return fromUser;
  return (
    pickPhone(item.contactPhone) ??
    "—"
  );
}

function pickTextField(item: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const v = item[key];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return null;
}

function pickDeliveryAddress(item: Record<string, unknown>): string {
  const main =
    pickTextField(item, "deliveryAddress", "delivery_address", "addressLine", "address") ??
    "";
  const parts: string[] = [];
  if (main) parts.push(main);

  const detailLabels: { label: string; keys: string[] }[] = [
    { label: "Подъезд", keys: ["entrance"] },
    { label: "Домофон", keys: ["intercom"] },
    { label: "Этаж", keys: ["floor"] },
    { label: "Кв.", keys: ["apartment", "apt"] },
  ];
  const details = detailLabels
    .map(({ label, keys }) => {
      const value = pickTextField(item, ...keys);
      return value ? `${label}: ${value}` : null;
    })
    .filter((x): x is string => x != null);

  if (details.length) parts.push(details.join(", "));
  if (parts.length === 0) return "—";
  return parts.join(" · ");
}

function toFiniteNumber(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function pickCookAddress(item: Record<string, unknown>): {
  addressLabel: string;
  mapsUrl: string;
} {
  const cook = item.cook;
  const source =
    cook && typeof cook === "object" && !Array.isArray(cook)
      ? (cook as Record<string, unknown>)
      : item;
  const lat = toFiniteNumber(source.latitude ?? source.lat);
  const lng = toFiniteNumber(source.longitude ?? source.lng ?? source.lon);
  if (lat === null || lng === null) {
    return { addressLabel: "—", mapsUrl: "" };
  }
  const addressLabel = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  return {
    addressLabel,
    mapsUrl: `https://www.google.com/maps?q=${lat},${lng}`,
  };
}

function pickCookPhone(item: Record<string, unknown>): string {
  const cook = item.cook;
  if (cook && typeof cook === "object" && !Array.isArray(cook)) {
    const c = cook as Record<string, unknown>;
    const fromCook = pickPhone(c.phone) ?? pickPhone(c.phoneNumber);
    if (fromCook) return fromCook;
    const chef = c.chef ?? c.user;
    if (chef && typeof chef === "object" && !Array.isArray(chef)) {
      const fromChef = pickPhoneFromUser(chef as Record<string, unknown>);
      if (fromChef !== "—") return fromChef;
    }
  }
  return pickPhone(item.cookPhone) ?? "—";
}

function pickCustomerLabel(item: Record<string, unknown>): string {
  const u = readNestedUser(item);
  if (u) {
    const parts = [u.firstName, u.lastName].filter(
      (x) => typeof x === "string" && x.trim(),
    ) as string[];
    if (parts.length) return parts.join(" ");
    if (typeof u.name === "string" && u.name.trim()) return u.name.trim();
    if (typeof u.phone === "string" && u.phone.trim()) return u.phone.trim();
    if (typeof u.phoneNumber === "string" && u.phoneNumber.trim()) {
      return u.phoneNumber.trim();
    }
  }
  const phone =
    item.customerPhone ?? item.phone ?? item.phoneNumber ?? item.contactPhone;
  if (typeof phone === "string" && phone.trim()) return phone.trim();
  return "—";
}

function pickCookLabel(item: Record<string, unknown>): string {
  const cook = item.cook;
  if (cook && typeof cook === "object" && !Array.isArray(cook)) {
    const c = cook as Record<string, unknown>;
    if (typeof c.businessName === "string" && c.businessName.trim()) {
      return c.businessName.trim();
    }
    if (typeof c.chefName === "string" && c.chefName.trim()) return c.chefName.trim();
    const chef = c.chef ?? c.user;
    if (chef && typeof chef === "object") {
      const ch = chef as Record<string, unknown>;
      const parts = [ch.firstName, ch.lastName].filter(
        (x) => typeof x === "string" && x.trim(),
      ) as string[];
      if (parts.length) return parts.join(" ");
    }
    const name = [c.firstName, c.lastName].filter(
      (x) => typeof x === "string" && x.trim(),
    ) as string[];
    if (name.length) return name.join(" ");
  }
  if (typeof item.cookBusinessName === "string" && item.cookBusinessName.trim()) {
    return item.cookBusinessName.trim();
  }
  if (typeof item.cookName === "string" && item.cookName.trim()) {
    return item.cookName.trim();
  }
  const cookId = item.cookId;
  return typeof cookId === "string" && cookId ? cookId : "—";
}

function readOrderLines(item: Record<string, unknown>): Record<string, unknown>[] {
  const raw = item.items ?? item.orderItems ?? item.lines ?? item.dishes;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (row): row is Record<string, unknown> => row !== null && typeof row === "object",
  );
}

function pickDishName(line: Record<string, unknown>): string {
  const dish = line.dish;
  if (dish && typeof dish === "object" && !Array.isArray(dish)) {
    const d = dish as Record<string, unknown>;
    const fromDish = d.name ?? d.title ?? d.dishName;
    if (typeof fromDish === "string" && fromDish.trim()) return fromDish.trim();
  }
  const direct = line.name ?? line.title ?? line.dishName ?? line.productName;
  if (typeof direct === "string" && direct.trim()) return direct.trim();
  return "—";
}

function parseLineQuantity(line: Record<string, unknown>): number {
  const q = line.quantity ?? line.qty ?? line.count ?? 1;
  const n = typeof q === "number" ? q : Number(q);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function parseLineUnitPrice(line: Record<string, unknown>): number | null {
  const candidates = [line.price, line.unitPrice, line.unit_price, line.amount];
  for (const c of candidates) {
    const n = typeof c === "number" ? c : Number(c);
    if (Number.isFinite(n)) return n;
  }
  const dish = line.dish;
  if (dish && typeof dish === "object" && !Array.isArray(dish)) {
    const d = dish as Record<string, unknown>;
    const p = d.price ?? d.unitPrice;
    const n = typeof p === "number" ? p : Number(p);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function normalizeLineItems(item: Record<string, unknown>): OrderLineItem[] {
  return readOrderLines(item).map((line, index) => {
    const quantity = parseLineQuantity(line);
    const unit = parseLineUnitPrice(line);
    const subtotal = unit != null ? unit * quantity : null;
    return {
      key: String(line.id ?? line.orderItemId ?? index),
      name: pickDishName(line),
      quantity,
      unitPrice: formatMoney(unit),
      subtotal: formatMoney(subtotal),
    };
  });
}

function pickItemsSummary(lines: OrderLineItem[]): string {
  if (lines.length === 0) return "—";
  const label = lines[0]?.name ?? "";
  const n = lines.length;
  if (!label || label === "—") return `${n} поз.`;
  return n > 1 ? `${label} (+${n - 1})` : label;
}

function normalizeOrderRow(item: Record<string, unknown>): OrderRow {
  const id = String(item.id ?? item.orderId ?? "");
  const orderNumber = String(item.orderNumber ?? item.number ?? id ?? "—");
  const lineItems = normalizeLineItems(item);
  const status = String(item.status ?? "—");
  const prepTime = buildPrepTimeFields(item, status);
  const { addressLabel: cookAddress, mapsUrl: cookMapsUrl } = pickCookAddress(item);
  return {
    key: id || orderNumber,
    id: id || orderNumber,
    orderNumber,
    status,
    rejectionReason:
      pickTextField(item, "rejectionReason", "rejection_reason") ?? "",
    paymentStatus: String(item.paymentStatus ?? item.payment_status ?? "—"),
    totalAmount: formatMoney(item.totalAmount ?? item.total ?? item.amount),
    commission: formatMoney(item.commission ?? item.platformFee),
    cookPayout: formatMoney(item.cookPayout),
    createdAt: formatDate(item.createdAt ?? item.created_at),
    customer: pickCustomerLabel(item),
    customerPhone: pickCustomerPhone(item),
    deliveryAddress: pickDeliveryAddress(item),
    cookAddress,
    cookMapsUrl,
    cook: pickCookLabel(item),
    cookPhone: pickCookPhone(item),
    ...prepTime,
    itemsSummary: pickItemsSummary(lineItems),
    lineItems,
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

function buildQuery(): Record<string, string | number | boolean> {
  const q: Record<string, string | number | boolean> = {
    page: filters.page,
    limit: filters.limit,
  };
  if (filters.status) {
    q.status = filters.status;
  }
  if (filters.listAll) {
    q.listAll = true;
  }
  return q;
}

async function loadOrders() {
  loading.value = true;
  error.value = "";
  try {
    const url = `${base.value}/api/v1/crm/orders`;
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
        .map((row) => normalizeOrderRow(row)),
      meta: normalizeListMeta(payload.meta),
    };
    filters.page = data.value.meta.page;
    filters.limit = data.value.meta.limit;
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Не удалось загрузить заказы.";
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

const columns: ColumnType<OrderRow>[] = [
  { title: "Заказ №", dataIndex: "orderNumber", key: "orderNumber", width: 120 },
  { title: "Статус", dataIndex: "status", key: "status", width: 200 },
  { title: "Оплата", dataIndex: "paymentStatus", key: "paymentStatus", width: 120 },
  {
    title: "Итого",
    dataIndex: "totalAmount",
    key: "totalAmount",
    align: "right",
    width: 120,
  },
  {
    title: "Комиссия (12%)",
    dataIndex: "commission",
    key: "commission",
    align: "right",
    width: 130,
  },
  {
    title: "К выплате",
    dataIndex: "cookPayout",
    key: "cookPayout",
    align: "right",
    width: 120,
  },
  { title: "Создан", dataIndex: "createdAt", key: "createdAt", width: 170 },
  { title: "Клиент", dataIndex: "customer", key: "customer", ellipsis: true },
  {
    title: "Телефон клиента",
    dataIndex: "customerPhone",
    key: "customerPhone",
    width: 140,
  },
  {
    title: "Адрес доставки",
    dataIndex: "deliveryAddress",
    key: "deliveryAddress",
    ellipsis: true,
    width: 220,
  },
  {
    title: "Адрес повора",
    dataIndex: "cookAddress",
    key: "cookAddress",
    ellipsis: true,
    width: 220,
  },
  { title: "Повар", dataIndex: "cook", key: "cook", ellipsis: true },
  {
    title: "Телефон повара",
    dataIndex: "cookPhone",
    key: "cookPhone",
    width: 140,
  },
  {
    title: "Время готовки",
    key: "prepTime",
    width: 220,
  },
  {
    title: "Позиции",
    dataIndex: "itemsSummary",
    key: "itemsSummary",
    ellipsis: true,
  },
  {
    title: "",
    key: "actions",
    fixed: "right",
    width: 96,
    align: "center",
  },
];

const lineItemColumns: ColumnType<OrderLineItem>[] = [
  { title: "Блюдо", dataIndex: "name", key: "name", ellipsis: true },
  {
    title: "Кол-во",
    dataIndex: "quantity",
    key: "quantity",
    width: 72,
    align: "right",
  },
  {
    title: "Цена",
    dataIndex: "unitPrice",
    key: "unitPrice",
    width: 120,
    align: "right",
  },
  {
    title: "Сумма",
    dataIndex: "subtotal",
    key: "subtotal",
    width: 120,
    align: "right",
  },
];

const tableScrollX = 2220;

const expandable = {
  expandRowByClick: true,
  columnWidth: 48,
};

function openStatusModal(record: OrderRow) {
  statusModalOrder.value = {
    id: record.id,
    orderNumber: record.orderNumber,
    status: record.status,
  };
  statusModalOpen.value = true;
}

function openPaymentModal(record: OrderRow) {
  paymentModalOrder.value = {
    id: record.id,
    orderNumber: record.orderNumber,
    paymentStatus: record.paymentStatus,
  };
  paymentModalOpen.value = true;
}

function onStatusChangeSuccess() {
  void loadOrders();
}

function onPaymentChangeSuccess() {
  void loadOrders();
}

const pagination = computed<TablePaginationConfig>(() => ({
  current: filters.page,
  pageSize: filters.limit,
  total: data.value.meta.total,
  showSizeChanger: true,
  pageSizeOptions: ["10", "20", "50", "100"],
  showTotal: (total: number) => `Всего ${total} заказов`,
}));

function handleTableChange(pag: TablePaginationConfig) {
  const nextPage = pag.current ?? filters.page;
  const nextSize = pag.pageSize ?? filters.limit;
  if (nextSize !== filters.limit) {
    filters.limit = nextSize;
    filters.page = 1;
    void loadOrders();
    return;
  }
  if (nextPage !== filters.page) {
    filters.page = nextPage;
    void loadOrders();
  }
}

const statusFilterModel = computed({
  get: () => (filters.status ?? "") as string,
  set: (v: string | number | null | undefined) => {
    const raw = v === null || v === undefined ? "" : String(v);
    filters.status = ORDER_STATUSES.includes(raw as OrderStatus)
      ? (raw as OrderStatus)
      : undefined;
  },
});

function applyFilters() {
  filters.page = 1;
  void loadOrders();
}

onMounted(() => {
  void loadOrders();
});
</script>

<template>
  <div
    class="rounded-t-3xl min-h-[calc(100vh-3.25rem)] bg-white px-4 py-6 pb-12 font-sans text-neutral-900 sm:px-6 md:px-8">
    <header class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-900">Заказы</h1>
        <!-- <p class="mt-1 text-sm text-neutral-500">
          Вход выполнен как
          {{ user?.firstName ?? "…" }}
          <span v-if="user?.role" class="text-neutral-400">({{ user.role }})</span>
        </p> -->
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button"
          class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
          :disabled="loading" @click="loadOrders">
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

    <div class="mb-4 flex flex-wrap items-center gap-4">
      <div class="flex min-w-[220px] flex-1 flex-col gap-1 sm:max-w-xs">
        <span class="text-xs font-medium text-neutral-500">Статус</span>
        <a-select v-model:value="statusFilterModel" :options="statusSelectOptions" class="w-full"
          placeholder="Фильтр по статусу" allow-clear @change="applyFilters" />
      </div>
      <div class="flex items-center gap-2 pt-5">
        <a-switch v-model:checked="filters.listAll" @change="applyFilters" />
        <span class="text-sm text-neutral-700">Показать все статусы</span>
      </div>
    </div>

    <a-table size="middle" :columns="columns" :data-source="data.items" :loading="loading" :pagination="pagination"
      :scroll="{ x: tableScrollX }" :expandable="expandable" @change="handleTableChange">
      <template #expandedRowRender="{ record }">
        <div class="py-1 pl-12 pr-4">
          <p v-if="(record as OrderRow).deliveryAddress && (record as OrderRow).deliveryAddress !== '—'"
            class="mb-3 text-sm text-neutral-700">
            <span class="font-medium text-neutral-900">Доставка:</span>
            {{ (record as OrderRow).deliveryAddress }}
          </p>
          <a-table v-if="(record as OrderRow).lineItems.length" size="small" :columns="lineItemColumns"
            :data-source="(record as OrderRow).lineItems" :pagination="false" row-key="key" />
          <p v-else class="m-0 py-2 text-sm text-neutral-500">Нет позиций</p>
        </div>
      </template>
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'status'">
          <div class="flex flex-col gap-1">
            <a-tag
              :color="record.status === 'CANCELLED' ? 'error' : record.status === 'CONFIRMED' ? 'success' : 'default'"
              class="text-center">{{
                formatOrderStatusLabel(record.status) }}</a-tag>
            <span v-if="record.status === 'CANCELLED' && (record as OrderRow).rejectionReason"
              class="text-xs leading-snug text-neutral-500">
              {{ (record as OrderRow).rejectionReason }}
            </span>
          </div>
        </template>
        <template v-else-if="column.key === 'paymentStatus'">
          <a-tag>{{ formatPaymentStatusLabel(record.paymentStatus) }}</a-tag>
        </template>
        <template v-else-if="column.key === 'cookAddress'">
          <a v-if="(record as OrderRow).cookMapsUrl" :href="(record as OrderRow).cookMapsUrl" target="_blank"
            rel="noopener noreferrer" class="text-primary no-underline hover:underline" @click.stop>
            {{ (record as OrderRow).cookAddress }}
          </a>
          <span v-else>{{ (record as OrderRow).cookAddress }}</span>
        </template>
        <template v-else-if="column.key === 'prepTime'">
          <div class="flex flex-col gap-0.5 text-xs leading-tight">
            <span class="text-neutral-800">{{ (record as OrderRow).prepTimeSummary }}</span>
            <!-- <span :class="(record as OrderRow).prepTimeDeltaClass">
              {{ (record as OrderRow).prepTimeDelta }}
            </span> -->
          </div>
        </template>
        <template v-else-if="column.key === 'actions'">
          <div class="inline-flex items-center gap-0.5">
            <button type="button"
              class="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-transparent text-neutral-500 transition hover:border-neutral-200 hover:bg-neutral-50 hover:text-primary"
              aria-label="Изменить статус заказа" @click.stop="openStatusModal(record as OrderRow)">
              <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M11 4H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2v-5M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
            <button type="button"
              class="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-transparent text-neutral-500 transition hover:border-neutral-200 hover:bg-neutral-50 hover:text-primary"
              aria-label="Изменить статус оплаты" @click.stop="openPaymentModal(record as OrderRow)">
              <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
            </button>
          </div>
        </template>
      </template>
    </a-table>

    <OrderStatusChangeModal v-model:open="statusModalOpen" :order="statusModalOrder" @success="onStatusChangeSuccess" />
    <OrderPaymentStatusChangeModal v-model:open="paymentModalOpen" :order="paymentModalOrder"
      @success="onPaymentChangeSuccess" />
  </div>
</template>
