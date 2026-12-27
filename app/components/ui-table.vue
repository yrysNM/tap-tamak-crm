<script setup lang="ts" generic="T extends Record<string, unknown>">
export type UiTableColumn<T> = {
  key: string;
  label: string;
  headerClass?: string;
  cellClass?: string;
  align?: "left" | "center" | "right";
  value?: (row: T) => unknown;
};

const props = withDefaults(
  defineProps<{
    columns: UiTableColumn<T>[];
    rows: T[];
    loading?: boolean;
    emptyText?: string;
    rowKey?: (row: T, index: number) => string | number;
    page?: number;
    totalPages?: number;
    total?: number;
    /** Rows per page, so the № column keeps counting on page 2+. */
    pageSize?: number;
    showPagination?: boolean;
    showIndex?: boolean;
    /** Rows react to a press (and Enter) with `row-click`, e.g. to open a drawer. */
    clickable?: boolean;
  }>(),
  {
    loading: false,
    emptyText: "Записи не найдены.",
    page: 1,
    totalPages: 1,
    total: 0,
    pageSize: undefined,
    showPagination: true,
    showIndex: true,
    clickable: false,
  },
);

const emit = defineEmits<{
  "update:page": [page: number];
  "row-click": [row: T];
}>();

function onRowClick(row: T) {
  if (props.clickable) emit("row-click", row);
}

function alignClass(align?: UiTableColumn<T>["align"]) {
  if (align === "center") return "text-center";
  if (align === "right") return "text-right";
  return "text-left";
}

function cellValue(row: T, col: UiTableColumn<T>) {
  return col.value ? col.value(row) : row[col.key];
}

function fallbackDisplay(value: unknown) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string" && !value.trim()) return "—";
  return String(value);
}

const colCount = computed(() => props.columns.length + (props.showIndex ? 1 : 0));

function rowNumber(rowIndex: number) {
  return (Math.max(props.page, 1) - 1) * (props.pageSize ?? props.rows.length) + rowIndex + 1;
}

const canGoPrev = computed(() => props.page > 1);
const canGoNext = computed(() => props.page < props.totalPages);

function setPage(next: number) {
  const clamped = Math.min(Math.max(next, 1), Math.max(props.totalPages, 1));
  if (clamped === props.page) return;
  emit("update:page", clamped);
}
</script>

<template>
  <div class="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th v-if="showIndex"
              class="w-12 border-b border-neutral-200 px-4 py-3 text-right font-medium text-neutral-500">
              №
            </th>
            <th v-for="col in columns" :key="col.key"
              class="border-b border-neutral-200 px-4 py-3 font-medium text-neutral-500"
              :class="[alignClass(col.align), col.headerClass]">
              {{ col.label }}
            </th>
          </tr>
        </thead>

        <tbody>
          <tr v-if="loading">
            <td :colspan="colCount" class="px-4 py-6 text-center text-sm text-neutral-500">
              Загрузка…
            </td>
          </tr>

          <template v-else>
            <tr v-if="!rows.length">
              <td :colspan="colCount" class="px-4 py-6 text-center text-sm text-neutral-500">
                <slot name="empty">
                  {{ emptyText }}
                </slot>
              </td>
            </tr>

            <tr v-for="(row, rowIndex) in rows" v-else :key="rowKey ? rowKey(row, rowIndex) : rowIndex"
              class="border-b border-neutral-100 last:border-b-0"
              :class="{ 'cursor-pointer transition-colors hover:bg-neutral-50 focus-visible:bg-neutral-50': clickable }"
              :tabindex="clickable ? 0 : undefined" @click="onRowClick(row)" @keydown.enter.self="onRowClick(row)">
              <td v-if="showIndex" class="w-12 px-4 py-3 text-right align-top tabular-nums text-neutral-400">
                {{ rowNumber(rowIndex) }}
              </td>
              <td v-for="col in columns" :key="col.key" class="px-4 py-3 align-top"
                :class="[alignClass(col.align), col.cellClass]">
                <slot :name="`cell-${col.key}`" :row="row" :value="cellValue(row, col)">
                  {{ fallbackDisplay(cellValue(row, col)) }}
                </slot>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>

    <footer v-if="showPagination && !loading"
      class="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3 text-xs text-neutral-500">
      <p class="m-0">
        Страница {{ page }} из {{ totalPages }}
        <span v-if="total > 0">({{ total }} всего)</span>
      </p>
      <div class="flex items-center gap-2">
        <button type="button"
          class="cursor-pointer rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!canGoPrev" @click="setPage(page - 1)">
          Назад
        </button>
        <button type="button"
          class="cursor-pointer rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!canGoNext" @click="setPage(page + 1)">
          Далее
        </button>
      </div>
    </footer>
  </div>
</template>
