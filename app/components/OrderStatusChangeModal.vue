<script setup lang="ts">
import {
  ORDER_STATUSES,
  formatOrderStatusLabel,
  isOrderStatus,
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

const statusOptions = ORDER_STATUSES.map((s) => ({
  value: s,
  label: formatOrderStatusLabel(s),
}));

const selectedStatus = ref<OrderStatus>("PENDING");
const saving = ref(false);
const error = ref("");

const statusConfirmTitle = computed(() => {
  if (!props.order) return "Change order status?";
  const from = formatOrderStatusLabel(props.order.status);
  const to = formatOrderStatusLabel(selectedStatus.value);
  return `Change status from "${from}" to "${to}"?`;
});

const statusConfirmDescription = computed(() => {
  if (!props.order) return undefined;
  return `Order #${props.order.orderNumber}`;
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
  const current = props.order?.status ?? "";
  selectedStatus.value = isOrderStatus(current) ? current : "PENDING";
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
    error.value = "No order selected.";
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
      e instanceof Error ? e.message : "Could not update order status.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <a-modal
    v-model:open="modalOpen"
    title="Change order status"
    :destroy-on-close="true"
    @cancel="close"
  >
    <p v-if="order" class="mb-4 text-sm text-neutral-600">
      Order <span class="font-medium text-neutral-900">#{{ order.orderNumber }}</span>
      <span class="text-neutral-400"> · </span>
      <span class="text-neutral-500">{{ order.id }}</span>
    </p>

    <a-alert v-if="error" type="error" :message="error" show-icon class="mb-4" />

    <a-form layout="vertical" @submit.prevent="handleSubmit">
      <a-form-item label="Status" required>
        <a-select v-model:value="selectedStatus" :options="statusOptions" class="w-full" :disabled="saving || !order"
          placeholder="Select status" />
      </a-form-item>
    </a-form>

    <template #footer>
      <a-button :disabled="saving" @click="close">Cancel</a-button>
      <a-popconfirm
        :title="statusConfirmTitle"
        :description="statusConfirmDescription"
        ok-text="Confirm"
        cancel-text="Cancel"
        :disabled="!order || saving"
        @confirm="handleSubmit"
      >
        <a-button type="primary" :loading="saving" :disabled="!order">
          Save
        </a-button>
      </a-popconfirm>
    </template>
  </a-modal>
</template>
