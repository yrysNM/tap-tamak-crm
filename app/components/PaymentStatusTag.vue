<script setup lang="ts">
import { formatPaymentStatusLabel } from "~/constants/paymentStatuses";

const props = defineProps<{ status: string }>();

const COLORS: Record<string, string> = {
  PENDING: "default",
  PROCESSING: "gold",
  COMPLETED: "success",
  FAILED: "error",
  REFUNDED: "purple",
};

const color = computed(() => COLORS[props.status] ?? "default");
</script>

<template>
  <a-tag :color="color" class="m-0">{{ formatPaymentStatusLabel(status) }}</a-tag>
</template>
