<script setup lang="ts">
const route = useRoute();
const pageid = computed(() => route.params.pageid as string);

const { data, pending, error, refresh } = await useAuthedFetch<
  Record<string, unknown>
>(() => `/api/tilda/pages/${pageid.value}`, {
  watch: [pageid],
});

function formatMeta(val: unknown) {
  if (val === null || val === undefined) return "—";
  if (
    typeof val === "string" ||
    typeof val === "number" ||
    typeof val === "boolean"
  ) {
    return String(val);
  }
  return JSON.stringify(val);
}
</script>

<template>
  <div
    class="min-h-screen bg-white px-4 py-6 pb-12 font-sans text-neutral-900 sm:px-6 md:px-8"
  >
    <header class="mb-5">
      <NuxtLink
        to="/"
        class="text-sm text-primary no-underline hover:underline"
      >
        ← All pages
      </NuxtLink>
    </header>

    <div v-if="pending" class="text-neutral-500">Loading…</div>
    <div v-else-if="error" class="text-red-600">
      Could not load this page from Tilda.
      <button
        type="button"
        class="ml-2 cursor-pointer border-0 bg-transparent p-0 text-primary underline decoration-primary/40 underline-offset-2"
        @click="() => refresh()"
      >
        Retry
      </button>
    </div>
    <article
      v-else-if="data"
      class="max-w-4xl rounded-xl border border-neutral-200 bg-white p-6 shadow-sm sm:px-8"
    >
      <h1 class="mb-4 text-xl font-semibold text-neutral-900">
        {{ formatMeta(data.title) }}
      </h1>
      <dl
        class="m-0 grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-6 gap-y-3"
      >
        <template v-for="(val, key) in data" :key="key">
          <div v-if="key !== 'htmlPreview' && key !== 'title'" class="m-0">
            <dt
              class="mb-0.5 text-xs font-normal uppercase tracking-wide text-neutral-500"
            >
              {{ key }}
            </dt>
            <dd class="m-0 break-all font-mono text-xs">
              {{ formatMeta(val) }}
            </dd>
          </div>
        </template>
      </dl>
      <h2 class="mb-2 mt-6 text-base font-semibold text-neutral-500">
        Body HTML (truncated preview)
      </h2>
      <pre
        class="m-0 max-h-[32rem] overflow-auto rounded-lg border border-neutral-200 bg-neutral-50 p-4 font-mono text-xs leading-relaxed text-neutral-800"
        >{{ data.htmlPreview }}</pre
      >
    </article>
  </div>
</template>
