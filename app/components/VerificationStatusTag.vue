<script setup lang="ts">
import { formatVerificationStatusLabel } from "~/constants/verificationStatuses";

const props = defineProps<{ status: string }>();

const COLORS: Record<string, string> = {
  PENDING: "default",
  UNDER_REVIEW: "gold",
  APPROVED: "success",
  REJECTED: "error",
};

const color = computed(() => COLORS[props.status] ?? "default");
</script>

<template>
  <a-tag :color="color" class="m-0">{{ formatVerificationStatusLabel(status) }}</a-tag>
</template>
