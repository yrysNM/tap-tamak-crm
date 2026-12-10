<script setup lang="ts">
import { formatOrderStatusLabel } from "~/constants/orderStatuses";

const props = defineProps<{ status: string }>();

const COLORS: Record<string, string> = {
  AWAITING_PAYMENT: "gold",
  AWAITING_COOK_ACCEPTANCE: "orange",
  PENDING: "default",
  CONFIRMED: "blue",
  COOKING: "processing",
  READY: "cyan",
  ON_THE_WAY: "geekblue",
  DELIVERED: "success",
  CANCELLED: "error",
};

const color = computed(() => COLORS[props.status] ?? "default");
</script>

<template>
  <a-tag :color="color" class="m-0">{{ formatOrderStatusLabel(status) }}</a-tag>
</template>
