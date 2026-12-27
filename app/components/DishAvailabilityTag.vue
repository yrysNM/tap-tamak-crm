<script setup lang="ts">
defineProps<{ available: boolean | null }>();
</script>

<template>
  <a-tag :color="available === true ? 'green' : available === false ? 'red' : 'default'" class="m-0">
    {{ available === true ? "Доступно" : available === false ? "Недоступно" : "Неизвестно" }}
  </a-tag>
</template>
