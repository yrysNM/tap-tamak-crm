<script setup lang="ts">
defineProps<{ cook: CrmCookInfo }>();
</script>

<template>
  <div class="rounded-xl border border-neutral-200 p-3">
    <p class="m-0 text-xs text-neutral-500">Повар</p>
    <p class="m-0 font-medium">{{ cook.name }}</p>
    <p v-if="cook.person && cook.person !== cook.name" class="m-0 text-neutral-700">{{ cook.person }}</p>
    <a v-if="cook.phone" :href="crmTel(cook.phone)">{{ cook.phone }}</a>
    <!-- The menus page filters by this ID. -->
    <p v-if="cook.id" class="m-0 mt-1 flex items-center gap-1 text-xs text-neutral-500">
      <span class="min-w-0 truncate font-mono">ID {{ cook.id }}</span>
      <CopyButton :text="cook.id" label="Скопировать ID повара" />
    </p>
  </div>
</template>
