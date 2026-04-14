<script setup lang="ts">
type Submission = {
  id: string;
  tranid: string;
  formid: string | null;
  payload: Record<string, string>;
  receivedAt: string;
};

type ListResponse = {
  items: Submission[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

/** Resolve payload value by preferred keys, case-insensitive (Tilda often sends Name, Email, Comments). */
function payloadPick(p: Record<string, string>, candidates: string[]): string {
  const entries = Object.entries(p);
  for (const want of candidates) {
    const w = want.toLowerCase();
    const hit = entries.find(([k]) => k.toLowerCase() === w);
    if (hit?.[1]?.trim()) return hit[1].trim();
  }
  for (const want of candidates) {
    const hit = entries.find(([k]) =>
      k.toLowerCase().includes(want.toLowerCase()),
    );
    if (hit?.[1]?.trim()) return hit[1].trim();
  }
  return "";
}

function rowEmail(row: Submission) {
  return payloadPick(row.payload, [
    "email",
    "Email",
    "E-mail",
    "Почта",
    "Электрондық пошта",
  ]);
}

function rowName(row: Submission) {
  return payloadPick(row.payload, [
    "name",
    "Name",
    "Аты-жөні",
    "Аты-жөніңіз",
    "ФИО",
  ]);
}

function rowPhone(row: Submission) {
  return payloadPick(row.payload, ["phone", "Phone", "Телефон"]);
}

/** Free-text / notes from Tilda export (`sub.csv`) or webhook. */
function rowMessage(row: Submission) {
  return payloadPick(row.payload, [
    "textarea",
    "note",
    "input",
    "Comments",
    "Comment",
    "Message",
    "Text",
    "Пікір",
    "Сіздің пікіріңіз",
  ]);
}

const { user, logout } = useAuth();

const { data, pending, error, refresh } = await useAuthedFetch<ListResponse>(
  "/api/submissions",
  {
    query: { page: 1, limit: 50 },
  },
);

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function truncate(s: string, max: number) {
  if (s.length <= max) return s;
  return `${s.slice(0, max)}…`;
}
</script>

<template>
  <div
    class="min-h-screen bg-white px-4 py-6 pb-12 font-sans text-neutral-900 sm:px-6 md:px-8"
  >
    <header class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-900">Cooker CRM</h1>
        <p class="mt-1 text-sm text-neutral-500">
          Signed in as
          {{ user?.firstName ?? "…" }}
          <span v-if="user?.role" class="text-neutral-400"
            >({{ user.role }})</span
          >
          · Leads from
          <span class="font-mono text-neutral-700">.data/sub.csv</span>
          plus live Tilda webhook rows (server memory)
        </p>
        <p class="mt-2 max-w-2xl text-xs leading-relaxed text-neutral-500">
          CSV export: use <span class="font-mono">created</span> or
          <span class="font-mono">receivedAt</span> for time,
          <span class="font-mono">formid</span>, optional
          <span class="font-mono">tranid</span> (generated if missing); columns
          such as <span class="font-mono">name</span>,
          <span class="font-mono">email</span>,
          <span class="font-mono">phone</span>,
          <span class="font-mono">textarea</span> /
          <span class="font-mono">note</span> become form-style fields. Edit the
          file and save—the list refreshes on next request. In Tilda: Site
          settings → Forms → Webhook:
          <span class="font-mono text-neutral-700"
            >https://YOUR_DOMAIN/api/webhooks/tilda?secret=…</span
          >
          (<span class="font-mono">TILDA_WEBHOOK_SECRET</span>). A webhook
          submission with the same <span class="font-mono">tranid</span> as a
          CSV row replaces that row in this view. Restarting the dev server
          clears only webhook rows, not
          <span class="font-mono">.data/sub.csv</span>.
        </p>
      </div>
      <button
        type="button"
        class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
        @click="logout"
      >
        Sign out
      </button>
    </header>

    <div v-if="pending" class="text-neutral-500">Loading submissions…</div>
      <div v-else-if="error" class="text-red-600">
        Could not load submissions.
        <button
          type="button"
          class="ml-2 cursor-pointer text-primary underline decoration-primary/40 underline-offset-2 hover:text-primary/90"
          @click="() => refresh()"
        >
          Retry
        </button>
      </div>
      <div
        v-else
        class="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm"
      >
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th
                class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500"
              >
                Received
              </th>
              <th
                class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500"
              >
                Email
              </th>
              <th
                class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500"
              >
                Name
              </th>
              <th
                class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500"
              >
                Phone
              </th>
              <th
                class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500"
              >
                Message
              </th>
              <th
                class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500"
              >
                Lead id
              </th>
              <th
                class="border-b border-neutral-200 px-4 py-3 text-left font-medium text-neutral-500"
              />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in data?.items ?? []"
              :key="row.id"
              class="border-b border-neutral-100 last:border-b-0"
            >
              <td class="px-4 py-3 align-top">
                {{ formatDate(row.receivedAt) }}
              </td>
              <td class="max-w-[10rem] truncate px-4 py-3 align-top text-xs">
                {{ rowEmail(row) || "—" }}
              </td>
              <td class="max-w-[8rem] truncate px-4 py-3 align-top">
                {{ rowName(row) || "—" }}
              </td>
              <td class="max-w-[9rem] truncate px-4 py-3 align-top text-xs">
                {{ rowPhone(row) || "—" }}
              </td>
              <td
                class="max-w-md px-4 py-3 align-top text-neutral-700"
                :title="rowMessage(row)"
              >
                {{ truncate(rowMessage(row), 120) || "—" }}
              </td>
              <td
                class="px-4 py-3 align-top font-mono text-xs text-neutral-500"
              >
                {{ row.tranid }}
              </td>
              <td class="whitespace-nowrap px-4 py-3 align-top">
                <NuxtLink
                  :to="`/submissions/${row.id}`"
                  class="text-primary no-underline hover:underline"
                >
                  Details
                </NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
        <p
          v-if="!data?.items?.length"
          class="m-0 px-4 py-6 text-center text-neutral-500"
        >
          No submissions yet. Add rows to
          <span class="font-mono">.data/sub.csv</span>
          or send a lead via the Tilda webhook (see hint above).
        </p>
        <footer
          v-if="data && data.totalPages > 1"
          class="border-t border-neutral-200 px-4 py-3 text-xs text-neutral-500"
        >
          Page {{ data.page }} of {{ data.totalPages }} ({{ data.total }} total)
        </footer>
      </div>
  </div>
</template>
