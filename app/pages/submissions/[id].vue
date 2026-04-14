<script setup lang="ts">
type Submission = {
  id: string;
  tranid: string;
  formid: string | null;
  payload: Record<string, string>;
  receivedAt: string;
};

const route = useRoute();
const id = computed(() => route.params.id as string);

const { data, pending, error, refresh } = await useAuthedFetch<Submission>(
  () => `/api/submissions/${id.value}`,
  {
    watch: [id],
  },
);

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const payloadJson = computed(() =>
  data.value ? JSON.stringify(data.value.payload, null, 2) : "",
);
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
        ← All submissions
      </NuxtLink>
    </header>

    <div v-if="pending" class="text-neutral-500">Loading…</div>
    <div v-else-if="error" class="text-red-600">
      Could not load this submission.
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
      class="max-w-3xl rounded-xl border border-neutral-200 bg-white p-6 shadow-sm sm:px-8"
    >
      <h1 class="mb-4 text-xl font-semibold text-neutral-900">
        Form submission
      </h1>
      <dl
        class="m-0 grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-6 gap-y-3"
      >
        <div class="m-0">
          <dt
            class="mb-0.5 text-xs font-normal uppercase tracking-wide text-neutral-500"
          >
            Received
          </dt>
          <dd class="m-0 text-sm">{{ formatDate(data.receivedAt) }}</dd>
        </div>
        <div class="m-0">
          <dt
            class="mb-0.5 text-xs font-normal uppercase tracking-wide text-neutral-500"
          >
            Tilda lead (tranid)
          </dt>
          <dd class="m-0 break-all font-mono text-xs">{{ data.tranid }}</dd>
        </div>
        <div class="m-0">
          <dt
            class="mb-0.5 text-xs font-normal uppercase tracking-wide text-neutral-500"
          >
            Form block (formid)
          </dt>
          <dd class="m-0 break-all font-mono text-xs">
            {{ data.formid ?? "—" }}
          </dd>
        </div>
        <div class="m-0">
          <dt
            class="mb-0.5 text-xs font-normal uppercase tracking-wide text-neutral-500"
          >
            Row id
          </dt>
          <dd class="m-0 break-all font-mono text-xs">{{ data.id }}</dd>
        </div>
      </dl>
      <h2 class="mb-2 mt-6 text-base font-semibold text-neutral-500">
        All fields (as sent by Tilda)
      </h2>
      <pre
        class="m-0 overflow-x-auto rounded-lg border border-neutral-200 bg-neutral-50 p-4 font-mono text-xs leading-relaxed text-neutral-800"
        >{{ payloadJson }}</pre
      >
    </article>
  </div>
</template>
