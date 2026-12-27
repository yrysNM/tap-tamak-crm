<script setup lang="ts">
/** One dish in a drawer list; a press opens the dish. */
defineProps<{ dish: CrmDishRow }>();
defineEmits<{ open: [] }>();
</script>

<template>
  <button type="button"
    class="flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-3 py-2 text-left hover:bg-neutral-50"
    @click="$emit('open')">
    <img v-if="dish.image" :src="dish.image" alt="" loading="lazy"
      class="size-12 flex-none rounded-lg border border-neutral-200 object-cover" />
    <span v-else
      class="flex size-12 flex-none items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-center text-xs text-neutral-400">
      нет фото
    </span>
    <span class="min-w-0 flex-1">
      <span class="block break-words font-medium">{{ dish.name }}</span>
      <span v-if="dish.isAvailable === false" class="block text-xs text-red-600">Недоступно</span>
    </span>
    <span class="whitespace-nowrap">{{ dish.price }}</span>
  </button>
</template>
