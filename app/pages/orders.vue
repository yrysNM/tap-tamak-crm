<script setup lang="ts">
import type { ColumnType } from "ant-design-vue/es/table/interface";
import {
  ORDER_STATUSES,
  formatOrderStatusLabel,
  type OrderStatus,
} from "~/constants/orderStatuses";

type Rec = Record<string, unknown>;

type OrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  total: string;
  /** Exact amount to look for in Kaspi Pay; empty when it equals the total. */
  payAmount: string;
  receiptVerdict: ReceiptCheck["verdict"] | "";
  reviewOverdueMin: number | null;
  customer: string;
  customerPhone: string;
  cook: string;
  createdAt: string;
  hasReceipt: boolean;
  itemsSummary: string;
  rejectionReason: string;
};

const route = useRoute();
const router = useRouter();
const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

/** "payment" = operator queue (AWAITING_PAYMENT), "all" = every status. */
const view = ref<"payment" | "all">("payment");
const statusFilter = ref<OrderStatus | undefined>(undefined);
const page = ref(1);
const limit = ref(20);

const loading = ref(true);
const error = ref("");
const rows = ref<OrderRow[]>([]);
const meta = ref<CrmListMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });

const { summary: paymentQueue, permission, requestPermission } = usePaymentReviewQueue();
// A new receipt in the queue: refresh the operator's list without a manual reload.
watch(
  () => paymentQueue.value.waiting,
  () => view.value === "payment" && !loading.value && void loadOrders(),
);

function verdictView(row: { receiptVerdict?: unknown }) {
  return asReceiptCheck({ verdict: row.receiptVerdict }) ? RECEIPT_VERDICT_VIEW[row.receiptVerdict as ReceiptCheck["verdict"]] : null;
}

const drawerOpen = ref(false);
const selectedId = ref<string | null>(null);

const viewOptions = [
  { value: "payment", label: "Ждут оплаты" },
  { value: "all", label: "Все заказы" },
];
const statusOptions = ORDER_STATUSES.map((s) => ({
  value: s,
  label: formatOrderStatusLabel(s),
  dot: CRM_ORDER_STATUS_DOT[s],
}));

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function toRow(o: Rec): OrderRow {
  const user = (o.user ?? null) as Rec | null;
  const cook = (o.cook ?? null) as Rec | null;
  const items = Array.isArray(o.items) ? (o.items as Rec[]) : [];
  const first = items[0];
  const firstName = first ? str(first.name) || str((first.dish as Rec | undefined)?.name) : "";
  return {
    id: String(o.id ?? ""),
    orderNumber: String(o.orderNumber ?? o.id ?? "—"),
    status: str(o.status),
    paymentStatus: str(o.paymentStatus),
    total: crmMoney(o.totalAmount),
    payAmount: o.payAmount != null && o.payAmount !== o.totalAmount ? crmMoney(o.payAmount) : "",
    receiptVerdict: asReceiptCheck(o.receiptCheck)?.verdict ?? "",
    reviewOverdueMin: isReviewOverdue(o.receiptReviewDueAt) ? overdueMinutes(o.receiptReviewDueAt) : null,
    customer: crmFullName(user) || "—",
    customerPhone: str(o.contactPhone) || str(user?.phone),
    cook: str(cook?.businessName) || crmFullName(cook?.user) || "—",
    createdAt: crmDate(o.createdAt),
    hasReceipt: !!(str(o.paymentReceiptPath) || str(o.checkoutPhotoPath)),
    itemsSummary: firstName
      ? items.length > 1
        ? `${firstName} +${items.length - 1}`
        : firstName
      : `${items.length} поз.`,
    rejectionReason: str(o.rejectionReason),
  };
}

let loadSeq = 0;
async function loadOrders() {
  const seq = ++loadSeq;
  loading.value = true;
  error.value = "";
  try {
    const query: Rec = { page: page.value, limit: limit.value };
    if (view.value === "all") {
      query.listAll = true;
      if (statusFilter.value) query.status = statusFilter.value;
    }
    const res = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/orders`, { query });
    if (seq !== loadSeq) return;
    const payload = crmUnwrap<Rec>(res) ?? {};
    const items = Array.isArray(payload.items) ? (payload.items as Rec[]) : [];
    rows.value = items.filter((x) => x && typeof x === "object").map(toRow);
    meta.value = crmMeta(payload.meta, page.value, limit.value);
  } catch (e) {
    if (seq !== loadSeq) return;
    error.value = crmError(e, "Не удалось загрузить заказы.");
    rows.value = [];
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function onViewChange() {
  page.value = 1;
  statusFilter.value = undefined;
  void loadOrders();
}

function onStatusChange() {
  page.value = 1;
  void loadOrders();
}

function onPage(p: number, size: number) {
  if (size !== limit.value) {
    limit.value = size;
    page.value = 1;
  } else {
    page.value = p;
  }
  void loadOrders();
}

function openOrder(id: string) {
  selectedId.value = id;
  drawerOpen.value = true;
  if (route.query.order !== id) {
    void router.replace({ query: { ...route.query, order: id } });
  }
}

watch(drawerOpen, (open) => {
  if (!open && route.query.order) {
    const { order: _omit, ...rest } = route.query;
    void router.replace({ query: rest });
  }
});

const columns: ColumnType<OrderRow>[] = [
  {
    title: "№", key: "index", width: 56, align: "right",
    customRender: ({ index }) => (meta.value.page - 1) * meta.value.limit + index + 1,
  },
  { title: "Заказ", dataIndex: "orderNumber", key: "orderNumber", width: 190 },
  { title: "Статус", key: "status", width: 190 },
  { title: "Сумма", dataIndex: "total", key: "total", align: "right", width: 120 },
  { title: "Клиент", key: "customer" },
  { title: "Повар", dataIndex: "cook", key: "cook" },
  { title: "Блюда", dataIndex: "itemsSummary", key: "itemsSummary", ellipsis: true },
  { title: "Создан", dataIndex: "createdAt", key: "createdAt", width: 150 },
];

function customRow(record: OrderRow) {
  return { onClick: () => openOrder(record.id), class: "cursor-pointer" };
}

onMounted(() => {
  const fromQuery = typeof route.query.order === "string" ? route.query.order : "";
  if (fromQuery) {
    view.value = "all";
    openOrder(fromQuery);
  }
  void loadOrders();
});
</script>

<template>
  <div class="px-4 py-5 sm:px-6 md:px-8">
    <header class="mb-4 flex items-center justify-between gap-3">
      <h1 class="m-0 text-xl font-semibold sm:text-2xl">Заказы</h1>
      <div class="flex items-center gap-2">
        <a-button v-if="permission === 'default'" @click="requestPermission">Уведомлять о чеках</a-button>
        <a-button :loading="loading" @click="loadOrders">Обновить</a-button>
      </div>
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
      <a-table size="middle" row-key="id" :columns="columns" :data-source="rows" :loading="loading"
        :pagination="false" :custom-row="customRow" :scroll="{ x: 1100 }">
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'status'">
            <div class="flex flex-wrap gap-1">
              <OrderStatusTag :status="record.status" />
              <PaymentStatusTag :status="record.paymentStatus" />
              <a-tag v-if="record.hasReceipt && record.status === 'AWAITING_PAYMENT'" color="green"
                class="m-0">Чек</a-tag>
              <a-tag v-if="verdictView(record) && record.status === 'AWAITING_PAYMENT'"
                :color="verdictView(record)!.color" class="m-0">
                {{ verdictView(record)!.label }}
              </a-tag>
              <a-tag v-if="record.reviewOverdueMin !== null" color="red" class="m-0">
                Ждёт {{ record.reviewOverdueMin }} мин сверх срока
              </a-tag>
            </div>
          </template>
          <template v-else-if="column.key === 'total'">
            <div class="leading-tight">
              <div>{{ record.total }}</div>
              <div v-if="record.payAmount" class="text-xs text-neutral-500">к оплате {{ record.payAmount }}</div>
            </div>
          </template>
          <template v-else-if="column.key === 'customer'">
            <div class="leading-tight">
              <div>{{ record.customer }}</div>
              <div class="text-xs text-neutral-500">{{ record.customerPhone }}</div>
            </div>
          </template>
        </template>
        <template #emptyText>
          <a-empty :description="view === 'payment' ? 'Нет заказов, ожидающих оплату' : 'Заказов нет'" />
        </template>
      </a-table>
    </div>

    <!-- Mobile cards -->
    <div class="md:hidden">
      <div v-if="loading && !rows.length" class="flex justify-center py-12"><a-spin /></div>
      <a-empty v-else-if="!rows.length" class="py-8"
        :description="view === 'payment' ? 'Нет заказов, ожидающих оплату' : 'Заказов нет'" />
      <ul v-else class="m-0 flex list-none flex-col gap-2 p-0">
        <li v-for="r in rows" :key="r.id">
          <button type="button"
            class="w-full cursor-pointer rounded-xl border border-neutral-200 bg-white p-3 text-left active:bg-neutral-50"
            @click="openOrder(r.id)">
            <div class="flex items-baseline justify-between gap-2">
              <span class="font-semibold">№{{ r.orderNumber }}</span>
              <span class="text-right leading-tight">
                <span class="block font-semibold">{{ r.total }}</span>
                <span v-if="r.payAmount" class="block text-xs text-neutral-500">к оплате {{ r.payAmount }}</span>
              </span>
            </div>
            <div class="mt-1 flex flex-wrap gap-1">
              <OrderStatusTag :status="r.status" />
              <PaymentStatusTag :status="r.paymentStatus" />
              <a-tag v-if="r.hasReceipt && r.status === 'AWAITING_PAYMENT'" color="green" class="m-0">Чек</a-tag>
              <a-tag v-if="verdictView(r) && r.status === 'AWAITING_PAYMENT'"
                :color="verdictView(r)!.color" class="m-0">
                {{ verdictView(r)!.label }}
              </a-tag>
              <a-tag v-if="r.reviewOverdueMin !== null" color="red" class="m-0">
                Ждёт {{ r.reviewOverdueMin }} мин сверх срока
              </a-tag>
            </div>
            <p class="m-0 mt-2 truncate text-sm text-neutral-700">{{ r.customer }} → {{ r.cook }}</p>
            <p class="m-0 truncate text-xs text-neutral-500">{{ r.itemsSummary }} · {{ r.createdAt }}</p>
            <p v-if="r.status === 'CANCELLED' && r.rejectionReason" class="m-0 mt-1 truncate text-xs text-red-600">
              {{ r.rejectionReason }}
            </p>
          </button>
        </li>
      </ul>
    </div>

    <div v-if="meta.total > meta.limit" class="mt-4 flex justify-center">
      <a-pagination :current="meta.page" :page-size="meta.limit" :total="meta.total" size="small"
        :show-size-changer="false" @change="onPage" />
    </div>

    <OrderDetailDrawer v-model:open="drawerOpen" :order-id="selectedId" @changed="loadOrders" />
  </div>
</template>
