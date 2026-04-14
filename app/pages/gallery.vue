<script setup lang="ts">
type GalleryItem = {
  id?: string;
  url?: string;
  src?: string;
  path?: string;
  fileUrl?: string;
  thumbnailUrl?: string;
  name?: string;
  filename?: string;
  originalName?: string;
};

function normalizeGalleryResponse(data: unknown): GalleryItem[] {
  if (data == null) return [];
  if (Array.isArray(data)) return data as GalleryItem[];
  if (typeof data !== "object") return [];
  const o = data as Record<string, unknown>;
  if (Array.isArray(o.data)) return o.data as GalleryItem[];
  if (Array.isArray(o.items)) return o.items as GalleryItem[];
  if (o.data && typeof o.data === "object") {
    const inner = o.data as Record<string, unknown>;
    if (Array.isArray(inner.data)) return inner.data as GalleryItem[];
    if (Array.isArray(inner.items)) return inner.items as GalleryItem[];
  }
  return [];
}

function errMessage(e: unknown): string {
  if (e && typeof e === "object" && "data" in e) {
    const d = (e as { data?: { message?: string } }).data;
    if (d?.message) return d.message;
  }
  if (e instanceof Error) return e.message;
  return "Request failed";
}

const { accessToken, user, logout } = useAuth();
const { fetchWithAuthRetry } = useAuthedApiFetch();

const base = useApiBase();
const listUrl = computed(() => `${base.value}/api/v1/crm/gallery`);
const uploadUrl = computed(() => `${base.value}/api/v1/crm/gallery/upload`);

const items = ref<GalleryItem[]>([]);
const listPending = ref(true);
const listError = ref("");

const uploadPending = ref(false);
const uploadError = ref("");
const fileInput = ref<HTMLInputElement | null>(null);

function resolveImageUrl(item: GalleryItem): string {
  const raw =
    item.url ??
    item.src ??
    item.fileUrl ??
    item.thumbnailUrl ??
    item.path ??
    "";
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("/")) return `${base.value}${raw}`;
  return raw;
}

async function loadGallery() {
  listError.value = "";
  listPending.value = true;
  try {
    if (!accessToken.value) {
      listError.value = "Not signed in.";
      return;
    }
    const res = await fetchWithAuthRetry<unknown>(listUrl.value);
    items.value = normalizeGalleryResponse(res);
  } catch (e) {
    listError.value = errMessage(e);
  } finally {
    listPending.value = false;
  }
}

function openFilePicker() {
  uploadError.value = "";
  fileInput.value?.click();
}

async function onFilesSelected(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const files = input.files;
  if (!files?.length) return;
  if (!accessToken.value) {
    uploadError.value = "Not signed in.";
    input.value = "";
    return;
  }
  uploadPending.value = true;
  uploadError.value = "";
  try {
    for (const file of files) {
      const formData = new FormData();
      formData.append("file", file);
      await fetchWithAuthRetry(uploadUrl.value, {
        method: "POST",
        body: formData,
      });
    }
    await loadGallery();
  } catch (e) {
    uploadError.value = errMessage(e);
  } finally {
    uploadPending.value = false;
    input.value = "";
  }
}

const copiedKey = ref<string | null>(null);
let copiedClearTimer: ReturnType<typeof setTimeout> | null = null;

function itemKey(item: GalleryItem, index: number): string {
  return item.id ?? resolveImageUrl(item) ?? String(index);
}

async function copyImageUrl(url: string, key: string) {
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = url;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } finally {
      document.body.removeChild(ta);
    }
  }
  copiedKey.value = key;
  if (copiedClearTimer) clearTimeout(copiedClearTimer);
  copiedClearTimer = setTimeout(() => {
    copiedKey.value = null;
  }, 2000);
}

onMounted(() => {
  loadGallery();
});
</script>

<template>
  <div
    class="min-h-[calc(100vh-3.25rem)] bg-white px-4 py-6 pb-12 font-sans text-neutral-900 sm:px-6 md:px-8"
  >
    <header class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold text-neutral-900">Gallery</h1>
        <p class="mt-1 text-sm text-neutral-500">
          Signed in as
          {{ user?.firstName ?? "…" }}
          <span v-if="user?.role" class="text-neutral-400"
            >({{ user.role }})</span
          >
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          multiple
          class="sr-only"
          :disabled="uploadPending"
          @change="onFilesSelected"
        />
        <button
          type="button"
          class="cursor-pointer rounded-lg border border-primary bg-primary px-3 py-1.5 text-sm font-medium text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="uploadPending"
          @click="openFilePicker"
        >
          {{ uploadPending ? "Uploading…" : "Upload images" }}
        </button>
        <button
          type="button"
          class="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-primary transition hover:border-primary/40 hover:bg-primary/5"
          @click="logout"
        >
          Sign out
        </button>
      </div>
    </header>

    <p v-if="uploadError" class="mb-4 text-sm text-red-600">
      {{ uploadError }}
    </p>

    <div v-if="listPending" class="text-neutral-500">Loading gallery…</div>
    <div v-else-if="listError" class="text-red-600">
      {{ listError }}
      <button
        type="button"
        class="ml-2 cursor-pointer text-primary underline decoration-primary/40 underline-offset-2 hover:text-primary/90"
        @click="loadGallery"
      >
        Retry
      </button>
    </div>
    <div v-else-if="!items.length" class="text-sm text-neutral-500">
      No images yet. Use Upload to add some.
    </div>
    <ul
      v-else
      class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
    >
      <li
        v-for="(item, index) in items"
        :key="item.id ?? resolveImageUrl(item) ?? String(index)"
        class="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50"
      >
        <div
          v-if="resolveImageUrl(item)"
          class="group relative aspect-square"
        >
          <a
            :href="resolveImageUrl(item)"
            target="_blank"
            rel="noopener noreferrer"
            class="block h-full"
          >
            <img
              :src="resolveImageUrl(item)"
              :alt="item.name ?? item.filename ?? item.originalName ?? 'Gallery image'"
              class="h-full w-full object-cover"
              loading="lazy"
            />
          </a>
          <button
            type="button"
            class="absolute bottom-2 right-2 rounded-md border border-neutral-200/90 bg-white/95 px-2 py-1 text-xs font-medium text-neutral-700 shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary md:opacity-0 md:group-hover:opacity-100"
            :aria-label="copiedKey === itemKey(item, index) ? 'URL copied' : 'Copy image URL'"
            @click.stop="
              copyImageUrl(resolveImageUrl(item), itemKey(item, index))
            "
          >
            {{ copiedKey === itemKey(item, index) ? "Copied!" : "Copy" }}
          </button>
        </div>
        <div
          v-else
          class="flex aspect-square items-center justify-center p-2 text-center text-xs text-neutral-400"
        >
          No URL in payload
        </div>
        <p
          v-if="item.name ?? item.filename ?? item.originalName"
          class="truncate border-t border-neutral-200 bg-white px-2 py-1.5 text-xs text-neutral-600"
          :title="item.name ?? item.filename ?? item.originalName"
        >
          {{ item.name ?? item.filename ?? item.originalName }}
        </p>
      </li>
    </ul>
  </div>
</template>
