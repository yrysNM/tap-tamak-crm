<script setup lang="ts">
/**
 * Shared select for the CRM. Wraps Ant Design's a-select with the CRM look:
 * 40px tall, rounded, optional label above, optional color dot per option.
 *
 *   <UiSelect v-model="role" label="Роль" :options="[{ value: 'USER', label: 'Клиент' }]" />
 */
export type UiSelectValue = string | number;

export type UiSelectOption = {
  value: UiSelectValue;
  label: string;
  /** Hex color for a small status dot before the label. */
  dot?: string;
  /** Second line in the dropdown, muted. */
  hint?: string;
  disabled?: boolean;
};

const props = withDefaults(
  defineProps<{
    modelValue?: UiSelectValue | null;
    options: UiSelectOption[];
    label?: string;
    placeholder?: string;
    allowClear?: boolean;
    disabled?: boolean;
    loading?: boolean;
    size?: "small" | "middle" | "large";
    /** Shows a search box inside the dropdown (useful for 8+ options). */
    searchable?: boolean;
  }>(),
  {
    modelValue: undefined,
    label: "",
    placeholder: "Выберите",
    allowClear: false,
    disabled: false,
    loading: false,
    size: "middle",
    searchable: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: UiSelectValue | undefined];
  change: [value: UiSelectValue | undefined];
}>();

const id = useId();

const inner = computed({
  get: () => (props.modelValue === null ? undefined : props.modelValue),
  set: (v: UiSelectValue | undefined) => {
    emit("update:modelValue", v);
    emit("change", v);
  },
});

const byValue = computed(() => new Map(props.options.map((o) => [o.value, o])));

function filterOption(input: string, option?: Record<string, unknown>) {
  const o = byValue.value.get(option?.value as UiSelectValue);
  return !!o && o.label.toLowerCase().includes(input.trim().toLowerCase());
}
</script>

<template>
  <div class="ui-select flex min-w-0 flex-col gap-1">
    <label v-if="label" :for="id" class="text-xs font-medium text-neutral-500">{{ label }}</label>
    <a-select
      :id="id"
      v-model:value="inner"
      :options="options"
      :placeholder="placeholder"
      :allow-clear="allowClear"
      :disabled="disabled"
      :loading="loading"
      :size="size"
      :show-search="searchable"
      :filter-option="searchable ? filterOption : undefined"
      popup-class-name="ui-select-popup"
      :dropdown-match-select-width="false"
      class="w-full"
    >
      <template #option="{ value: v }">
        <span class="flex items-center gap-2">
          <span v-if="byValue.get(v)?.dot" class="size-2 shrink-0 rounded-full"
            :style="{ background: byValue.get(v)?.dot }" aria-hidden="true" />
          <span class="min-w-0">
            <span class="block truncate">{{ byValue.get(v)?.label }}</span>
            <span v-if="byValue.get(v)?.hint" class="block truncate text-xs text-neutral-400">
              {{ byValue.get(v)?.hint }}
            </span>
          </span>
        </span>
      </template>
      <template #optionLabel="{ value: v }">
        <span class="inline-flex max-w-full items-center gap-2 align-top">
          <span v-if="byValue.get(v)?.dot" class="size-2 shrink-0 rounded-full"
            :style="{ background: byValue.get(v)?.dot }" aria-hidden="true" />
          <span class="min-w-0 truncate">{{ byValue.get(v)?.label ?? v }}</span>
        </span>
      </template>
    </a-select>
  </div>
</template>

<style scoped>
.ui-select :deep(.ant-select-selector) {
  border-radius: 10px !important;
  border-color: #e5e5e5 !important;
  box-shadow: none !important;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.ui-select :deep(.ant-select:not(.ant-select-sm) .ant-select-selector) {
  min-height: 40px;
  align-items: center;
}
.ui-select :deep(.ant-select:not(.ant-select-disabled):hover .ant-select-selector) {
  border-color: #b9c9d3 !important;
}
.ui-select :deep(.ant-select-focused .ant-select-selector) {
  border-color: #0d6a99 !important;
  box-shadow: 0 0 0 3px rgba(13, 106, 153, 0.12) !important;
}
</style>

<style>
.ui-select-popup.ant-select-dropdown {
  min-width: 220px !important;
  max-width: calc(100vw - 24px);
  padding: 6px;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(17, 24, 39, 0.12);
}
.ui-select-popup .ant-select-item {
  border-radius: 8px;
  min-height: 38px;
  align-items: center;
}
.ui-select-popup .ant-select-item-option-selected:not(.ant-select-item-option-disabled) {
  background: rgba(13, 106, 153, 0.08);
  color: #0d6a99;
  font-weight: 600;
}
.ui-select-popup .ant-select-item-option-state {
  color: #0d6a99;
}
</style>
