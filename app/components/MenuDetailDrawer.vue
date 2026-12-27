<script setup lang="ts">
const props = defineProps<{
  open: boolean;
  menu: CrmMenuRow | null;
}>();

const emit = defineEmits<{ "update:open": [value: boolean] }>();

const drawerOpen = computed({
  get: () => props.open,
  set: (v: boolean) => emit("update:open", v),
});

const dishOpen = ref(false);
const dish = ref<CrmDishRow | null>(null);

function openDish(d: CrmDishRow) {
  dish.value = d;
  dishOpen.value = true;
}
</script>

<template>
  <a-drawer v-model:open="drawerOpen" placement="right" width="min(560px, 100vw)" :body-style="{ padding: '16px' }"
    destroy-on-close>
    <template #title>Меню на {{ menu?.date ?? "" }}</template>

    <div v-if="menu" class="flex flex-col gap-4 text-sm">
      <CookContactCard :cook="menu.cook" />

      <section>
        <h3 class="mb-2 text-sm font-semibold">Блюда · {{ menu.dishes.length }}</h3>
        <ul v-if="menu.dishes.length"
          class="m-0 list-none divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 p-0">
          <li v-for="d in menu.dishes" :key="d.id">
            <DishListItem :dish="d" @open="openDish(d)" />
          </li>
        </ul>
        <p v-else class="m-0 text-neutral-500">В меню нет блюд.</p>
      </section>

      <p class="m-0 text-xs text-neutral-500">Создано {{ menu.createdAt }}</p>
    </div>

    <DishDetailDrawer v-model:open="dishOpen" :dish="dish" />
  </a-drawer>
</template>
