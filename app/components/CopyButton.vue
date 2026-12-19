<script setup lang="ts">
import { message } from "ant-design-vue";

const props = withDefaults(defineProps<{ text: string; label?: string }>(), {
  label: "Скопировать",
});

const copied = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Clipboard API is missing on plain http or old browsers: fall back to a hidden textarea.
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(ta);
  if (!ok) throw new Error("copy failed");
}

async function copy() {
  const text = props.text.trim();
  if (!text) return;
  try {
    await writeClipboard(text);
    message.success("Скопировано");
    copied.value = true;
    clearTimeout(timer);
    timer = setTimeout(() => (copied.value = false), 1500);
  } catch {
    message.error("Не удалось скопировать");
  }
}

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <button type="button" class="copy-btn" :class="{ 'is-copied': copied }" :title="label" :aria-label="label"
    @click.stop.prevent="copy">
    <svg v-if="!copied" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </svg>
    <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
      stroke-linejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  </button>
</template>

<style scoped>
.copy-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-top: -2px;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  background: #fff;
  color: #525252;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s, border-color 0.15s;
}
.copy-btn:hover {
  background: #f5f5f5;
  color: #171717;
}
.copy-btn.is-copied {
  border-color: #a7f3d0;
  background: #ecfdf5;
  color: #047857;
}
.copy-btn svg {
  width: 16px;
  height: 16px;
}
</style>
