<script setup lang="ts">
import type { CrmUserRow } from "~/components/UserEditModal.vue";

/** A person from the users list: contacts, and for a cook their menus and dishes. */
const props = defineProps<{
  open: boolean;
  user: CrmUserRow | null;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  edit: [];
}>();

type Rec = Record<string, unknown>;
type Tab = "menus" | "dishes";

const PAGE_SIZE = 20;

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const drawerOpen = computed({
  get: () => props.open,
  set: (v: boolean) => emit("update:open", v),
});

const tab = ref<Tab>("menus");
const menus = ref<CrmMenuRow[]>([]);
const dishes = ref<CrmDishRow[]>([]);
const total = reactive({ menus: 0, dishes: 0 });
const page = reactive({ menus: 1, dishes: 1 });
const loading = reactive({ menus: false, dishes: false });
const error = reactive({ menus: "", dishes: "" });

const name = computed(() => crmFullName(props.user) || props.user?.phone || "—");
const image = computed(() => crmAssetUrl(base.value, props.user?.imageUrl));
const cookId = computed(() => props.user?.cookId ?? null);

// Grows when another person is opened, so late answers for the previous one are dropped.
let openSeq = 0;

async function load(kind: Tab) {
  const id = cookId.value;
  if (!id) return;
  const seq = openSeq;
  const wanted = page[kind];
  loading[kind] = true;
  error[kind] = "";
  try {
    const res = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/${kind}`, {
      query: { cookId: id, page: wanted, limit: PAGE_SIZE },
    });
    if (seq !== openSeq || wanted !== page[kind]) return;
    const payload = crmUnwrap<Rec>(res) ?? {};
    const items = Array.isArray(payload.items) ? (payload.items as Rec[]) : [];
    if (kind === "menus") menus.value = items.map((x) => toMenuRow(x, base.value));
    else dishes.value = items.map((x) => toDishRow(x, base.value));
    total[kind] = crmMeta(payload.meta, wanted, PAGE_SIZE).total;
  } catch (e) {
    if (seq !== openSeq || wanted !== page[kind]) return;
    error[kind] = crmError(e, kind === "menus" ? "Не удалось загрузить меню." : "Не удалось загрузить блюда.");
  } finally {
    if (seq === openSeq && wanted === page[kind]) loading[kind] = false;
  }
}

function onPage(kind: Tab, next: number) {
  page[kind] = next;
  void load(kind);
}

watch(
  () => [props.open, props.user?.id] as const,
  ([open]) => {
    if (!open) return;
    openSeq += 1;
    tab.value = "menus";
    menus.value = [];
    dishes.value = [];
    for (const kind of ["menus", "dishes"] as const) {
      total[kind] = 0;
      page[kind] = 1;
      loading[kind] = false;
      error[kind] = "";
      void load(kind);
    }
  },
  { immediate: true },
);

const tabOptions = computed(() => [
  { value: "menus", label: `Меню · ${total.menus}` },
  { value: "dishes", label: `Блюда · ${total.dishes}` },
]);

const menuOpen = ref(false);
const menu = ref<CrmMenuRow | null>(null);
const dishOpen = ref(false);
const dish = ref<CrmDishRow | null>(null);

function openMenu(m: CrmMenuRow) {
  menu.value = m;
  menuOpen.value = true;
}
function openDish(d: CrmDishRow) {
  dish.value = d;
  dishOpen.value = true;
}
function dishNames(m: CrmMenuRow): string {
  return m.dishes.map((d) => d.name).join(", ");
}
</script>

<template>
  <a-drawer v-model:open="drawerOpen" placement="right" width="min(560px, 100vw)" :body-style="{ padding: '16px' }"
    destroy-on-close>
    <template #title>{{ name }}</template>

    <div v-if="user" class="flex flex-col gap-4 text-sm">
      <section class="flex items-center gap-3 rounded-xl border border-neutral-200 p-3">
        <img v-if="image" :src="image" alt=""
          class="size-14 flex-none rounded-xl border border-neutral-200 object-cover" />
        <div class="min-w-0 flex-1">
          <p v-if="user.businessName" class="m-0 break-words font-medium">{{ user.businessName }}</p>
          <p class="m-0 text-neutral-600">{{ crmRoleLabel(user.role) }}<template v-if="!user.isActive"> ·
              <span class="text-red-600">заблокирован</span></template></p>
          <a v-if="crmTel(user.phone)" :href="crmTel(user.phone)">{{ user.phone }}</a>
          <p v-if="user.email" class="m-0 break-words text-neutral-600">{{ user.email }}</p>
        </div>
        <a-button @click="emit('edit')">Изменить</a-button>
      </section>

      <p v-if="!cookId" class="m-0 rounded-xl bg-neutral-50 py-8 text-center text-neutral-500">
        Это не повар: меню и блюд нет.
      </p>

      <template v-else>
        <a-segmented v-model:value="tab" :options="tabOptions" block />

        <a-alert v-if="error[tab]" type="error" :message="error[tab]" show-icon>
          <template #action><a-button size="small" @click="load(tab)">Повторить</a-button></template>
        </a-alert>
        <div v-else-if="loading[tab]" class="flex justify-center py-12"><a-spin /></div>

        <template v-else-if="tab === 'menus'">
          <a-empty v-if="!menus.length" description="Меню ещё нет" class="py-6" />
          <ul v-else
            class="m-0 list-none divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 p-0">
            <li v-for="m in menus" :key="m.id">
              <button type="button"
                class="block w-full cursor-pointer border-0 bg-transparent px-3 py-2 text-left hover:bg-neutral-50"
                @click="openMenu(m)">
                <span class="flex justify-between gap-3">
                  <span class="font-medium">{{ m.date }}</span>
                  <span class="whitespace-nowrap text-neutral-600">{{ crmDishesCount(m.dishes.length) }}</span>
                </span>
                <span class="block truncate text-xs text-neutral-500">{{ dishNames(m) }}</span>
              </button>
            </li>
          </ul>
        </template>

        <template v-else>
          <a-empty v-if="!dishes.length" description="Блюд ещё нет" class="py-6" />
          <ul v-else
            class="m-0 list-none divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 p-0">
            <li v-for="d in dishes" :key="d.id">
              <DishListItem :dish="d" @open="openDish(d)" />
            </li>
          </ul>
        </template>

        <div v-if="total[tab] > PAGE_SIZE" class="flex justify-center">
          <a-pagination :current="page[tab]" :page-size="PAGE_SIZE" :total="total[tab]" size="small"
            :show-size-changer="false" @change="(p: number) => onPage(tab, p)" />
        </div>
      </template>
    </div>

    <MenuDetailDrawer v-model:open="menuOpen" :menu="menu" />
    <DishDetailDrawer v-model:open="dishOpen" :dish="dish" />
  </a-drawer>
</template>
