<script setup lang="ts">
import {
  nextOrderStatuses,
  formatOrderStatusLabel,
  type OrderForStatusChange,
  type OrderStatus,
} from "~/constants/orderStatuses";

const props = defineProps<{
  open: boolean;
  order: OrderForStatusChange | null;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  success: [];
}>();

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

// Only statuses reachable from the current one; the API rejects the rest.
const statusOptions = computed(() =>
  nextOrderStatuses(props.order?.status ?? "").map((s) => ({
    value: s,
    label: formatOrderStatusLabel(s),
    dot: CRM_ORDER_STATUS_DOT[s],
  })),
);

const selectedStatus = ref<OrderStatus>("PENDING");
const saving = ref(false);
const error = ref("");

const statusConfirmTitle = computed(() => {
  if (!props.order) return "Изменить статус заказа?";
  const from = formatOrderStatusLabel(props.order.status);
  const to = formatOrderStatusLabel(selectedStatus.value);
  return `Изменить статус с «${from}» на «${to}»?`;
});

const statusConfirmDescription = computed(() => {
  if (!props.order) return undefined;
  return `Заказ №${props.order.orderNumber}`;
});

const modalOpen = computed({
  get: () => props.open,
  set: (value: boolean) => emit("update:open", value),
});

function orderStatusUrl(orderId: string) {
  return `${base.value}/api/v1/crm/orders/${encodeURIComponent(orderId)}/status`;
}

function resetForm() {
  error.value = "";
  const first = statusOptions.value[0]?.value;
  if (first) selectedStatus.value = first;
}

watch(
  () => [props.open, props.order?.id, props.order?.status] as const,
  ([open]) => {
    if (open) resetForm();
  },
);

function close() {
  modalOpen.value = false;
  error.value = "";
}

async function handleSubmit() {
  if (!props.order?.id) {
    error.value = "Заказ не выбран.";
    return;
  }

  saving.value = true;
  error.value = "";
  try {
    await fetchWithAuthRetry(orderStatusUrl(props.order.id), {
      method: "POST",
      body: { status: selectedStatus.value },
    });
    emit("success");
    close();
  } catch (e) {
    error.value =
      e instanceof Error ? e.message : "Не удалось обновить статус заказа.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <a-modal v-model:open="modalOpen" title="Изменить статус заказа" :destroy-on-close="true" @cancel="close">
    <p v-if="order" class="mb-4 text-sm text-neutral-600">
      Заказ <span class="font-medium text-neutral-900">№{{ order.orderNumber }}</span>
      <span class="text-neutral-400"> · </span>
      <span class="text-neutral-500">{{ order.id }}</span>
    </p>

    <a-alert v-if="error" type="error" :message="error" show-icon class="mb-4" />

    <a-form layout="vertical" @submit.prevent="handleSubmit">
      <UiSelect v-model="selectedStatus" label="Статус" :options="statusOptions" :disabled="saving || !order || !statusOptions.length"
        placeholder="Выберите статус" />
    </a-form>

    <template #footer>
      <a-button :disabled="saving" @click="close">Отмена</a-button>
      <a-popconfirm :title="statusConfirmTitle" :description="statusConfirmDescription" ok-text="Подтвердить"
        cancel-text="Отмена" :disabled="!order || saving || !statusOptions.length" @confirm="handleSubmit">
        <a-button type="primary" :loading="saving" :disabled="!order || !statusOptions.length">
          Сохранить
        </a-button>
      </a-popconfirm>
    </template>
  </a-modal>
</template>
