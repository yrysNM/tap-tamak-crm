<script setup lang="ts">
const props = defineProps<{
  open: boolean;
  dish: CrmDishRow | null;
}>();

const emit = defineEmits<{ "update:open": [value: boolean] }>();

const drawerOpen = computed({
  get: () => props.open,
  set: (v: boolean) => emit("update:open", v),
});

const facts = computed(() => {
  const d = props.dish;
  if (!d) return [];
  return [
    ["Приготовление", crmPreparationLabel(d.preparationType)],
    ["Время готовки", d.cookingMin ? crmMinutes(d.cookingMin) : ""],
    ["Порций в блюде", String(d.portions)],
    ["Калории", d.calories != null ? `${d.calories} ккал` : ""],
    ["Категория", d.category],
    ["Теги", d.tags.join(", ")],
    ["Добавлено", d.createdAt],
  ].filter(([, v]) => v);
});
</script>

<template>
  <a-drawer v-model:open="drawerOpen" placement="right" width="min(560px, 100vw)" :body-style="{ padding: '16px' }"
    destroy-on-close>
    <template #title>{{ dish?.name ?? "Блюдо" }}</template>

    <div v-if="dish" class="flex flex-col gap-4 text-sm">
      <section class="flex flex-wrap items-center gap-2">
        <DishAvailabilityTag :available="dish.isAvailable" />
        <span class="ml-auto text-lg font-semibold">{{ dish.price }}</span>
      </section>

      <a-image v-if="dish.image" :src="dish.image" :alt="dish.name" width="100%"
        class="max-h-80 rounded-xl object-cover" />
      <p v-else class="m-0 rounded-xl bg-neutral-50 py-8 text-center text-neutral-500">Фото нет</p>

      <p v-if="dish.description" class="m-0 whitespace-pre-line break-words text-neutral-700">{{ dish.description }}</p>

      <section class="rounded-xl border border-neutral-200 p-3">
        <dl class="m-0 grid grid-cols-[auto,1fr] gap-x-4 gap-y-1">
          <template v-for="[label, value] in facts" :key="label">
            <dt class="text-neutral-500">{{ label }}</dt>
            <dd class="m-0 break-words">{{ value }}</dd>
          </template>
        </dl>
      </section>

      <CookContactCard :cook="dish.cook" />
    </div>
  </a-drawer>
</template>
