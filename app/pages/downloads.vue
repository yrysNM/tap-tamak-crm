<script setup lang="ts">
import { message } from "ant-design-vue";

type ApkFile = { name: string; size: number; uploadedAt: string; notes: string };

const auth = useAuth();
const { fetchWithAuthRetry } = useAuthedApiFetch();

const loading = ref(true);
const error = ref("");
const files = ref<ApkFile[]>([]);
const latest = computed(() => files.value[0] ?? null);
const older = computed(() => files.value.slice(1));
const downloading = ref<string | null>(null);
const deleting = ref<string | null>(null);

async function load() {
  loading.value = true;
  error.value = "";
  try {
    files.value = await fetchWithAuthRetry<ApkFile[]>("/api/app-releases");
  } catch (e) {
    error.value = crmError(e, "Не удалось загрузить список версий.");
  } finally {
    loading.value = false;
  }
}

async function download(f: ApkFile) {
  downloading.value = f.name;
  try {
    const { url } = await fetchWithAuthRetry<{ url: string }>("/api/app-releases/link", {
      method: "POST",
      body: { name: f.name },
    });
    window.location.href = url;
  } catch (e) {
    message.error(crmError(e, "Не удалось скачать файл."));
  } finally {
    // keep the spinner briefly: the browser starts the download in the background
    setTimeout(() => (downloading.value = null), 1500);
  }
}

async function remove(f: ApkFile) {
  deleting.value = f.name;
  try {
    await fetchWithAuthRetry(`/api/app-releases/${encodeURIComponent(f.name)}`, { method: "DELETE" });
    files.value = files.value.filter((x) => x.name !== f.name);
    message.success("Версия удалена");
  } catch (e) {
    message.error(crmError(e, "Не удалось удалить."));
  } finally {
    deleting.value = null;
  }
}

/* ---------- upload ---------- */

const fileInput = ref<HTMLInputElement | null>(null);
const picked = ref<File | null>(null);
const uploadName = ref("");
const notes = ref("");
const uploading = ref(false);
const progress = ref(0);

function safeName(raw: string): string {
  let n = raw.trim().replace(/[^A-Za-z0-9._+-]+/g, "-").replace(/^[^A-Za-z0-9]+/, "");
  if (!n.toLowerCase().endsWith(".apk")) n = `${n.replace(/\.+$/, "")}.apk`;
  return n.slice(-120);
}

function onPick(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0] ?? null;
  picked.value = f;
  uploadName.value = f ? safeName(f.name) : "";
  progress.value = 0;
}

function putFile(file: File, name: string, text: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const q = new URLSearchParams({ name, notes: text });
    xhr.open("PUT", `/api/app-releases?${q}`);
    xhr.setRequestHeader("Authorization", `Bearer ${auth.accessToken.value ?? ""}`);
    xhr.setRequestHeader("Content-Type", "application/vnd.android.package-archive");
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) progress.value = Math.round((ev.loaded / ev.total) * 100);
    };
    xhr.onload = () => resolve(xhr.status);
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(file);
  });
}

async function upload() {
  const file = picked.value;
  if (!file) return;
  const name = safeName(uploadName.value || file.name);
  if (files.value.some((f) => f.name === name)) {
    message.error("Файл с таким именем уже есть. Измените имя.");
    return;
  }
  uploading.value = true;
  progress.value = 0;
  try {
    let status = await putFile(file, name, notes.value.trim());
    if (status === 401 && auth.refreshToken.value) {
      await auth.refreshSession();
      progress.value = 0;
      status = await putFile(file, name, notes.value.trim());
    }
    if (status === 401) return void (await auth.logout());
    if (status === 413) throw new Error("Файл слишком большой.");
    if (status === 400) throw new Error("Это не APK-файл или неверное имя.");
    if (status < 200 || status >= 300) throw new Error(`Ошибка сервера (${status}).`);
    message.success("Версия загружена");
    picked.value = null;
    uploadName.value = "";
    notes.value = "";
    if (fileInput.value) fileInput.value.value = "";
    await load();
  } catch (e) {
    message.error(e instanceof Error && e.message !== "network" ? e.message : "Не удалось загрузить файл.");
  } finally {
    uploading.value = false;
  }
}

function sizeMb(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

onMounted(load);
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-5 sm:px-6 md:px-8">
    <header class="mb-3 flex items-center justify-between gap-3">
      <h1 class="m-0 text-xl font-semibold sm:text-2xl">Приложение (APK)</h1>
      <a-button :loading="loading" @click="load">Обновить</a-button>
    </header>

    <p class="mb-4 mt-0 text-sm text-neutral-600">
      Откройте эту страницу на телефоне и нажмите «Скачать». Затем откройте скачанный файл и нажмите «Установить».
      Если телефон спросит, разрешите установку из браузера.
    </p>

    <a-alert v-if="error" type="error" :message="error" show-icon class="mb-4" />

    <div v-if="loading && !files.length" class="flex justify-center py-12"><a-spin /></div>
    <a-empty v-else-if="!files.length && !error" description="Пока нет ни одной версии" class="py-6" />

    <template v-else-if="latest">
      <section class="mb-6 rounded-2xl border border-[#0d6a99]/25 bg-[#0d6a99]/5 p-4 sm:p-5">
        <div class="mb-1 flex flex-wrap items-center gap-2">
          <a-tag color="blue" class="m-0">Последняя</a-tag>
          <span class="text-xs text-neutral-500">{{ crmDate(latest.uploadedAt) }} · {{ sizeMb(latest.size) }}</span>
        </div>
        <h2 class="m-0 break-all text-lg font-semibold">{{ latest.name }}</h2>
        <p v-if="latest.notes" class="mb-0 mt-2 whitespace-pre-line text-sm text-neutral-700">{{ latest.notes }}</p>

        <button type="button" :disabled="downloading === latest.name"
          class="mt-4 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-[#0d6a99] px-4 py-3 text-base font-semibold text-white hover:bg-[#0b5a82] disabled:opacity-70"
          @click="download(latest)">
          <a-spin v-if="downloading === latest.name" size="small" />
          <svg v-else class="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          </svg>
          Скачать APK
        </button>
      </section>

      <section v-if="older.length" class="mb-6">
        <h2 class="mb-2 mt-0 text-base font-semibold text-neutral-600">Предыдущие версии</h2>
        <ul class="m-0 flex list-none flex-col gap-2 p-0">
          <li v-for="f in older" :key="f.name" class="rounded-xl border border-neutral-200 p-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="m-0 break-all font-semibold">{{ f.name }}</p>
                <p class="m-0 text-xs text-neutral-500">{{ crmDate(f.uploadedAt) }} · {{ sizeMb(f.size) }}</p>
              </div>
              <a-button size="small" :loading="downloading === f.name" @click="download(f)">Скачать</a-button>
            </div>
            <p v-if="f.notes" class="mb-0 mt-2 line-clamp-3 whitespace-pre-line text-sm text-neutral-600">{{ f.notes }}</p>
          </li>
        </ul>
      </section>
    </template>

    <section class="rounded-2xl border border-dashed border-neutral-300 p-4 sm:p-5">
      <h2 class="mb-1 mt-0 text-base font-semibold">Загрузить новую версию</h2>
      <p class="mb-3 mt-0 text-xs text-neutral-500">
        Обычно с компьютера: build\app\outputs\flutter-apk\app-release.apk
      </p>
      <div class="flex flex-col gap-2">
        <input ref="fileInput" type="file" accept=".apk,application/vnd.android.package-archive"
          class="text-sm" :disabled="uploading" @change="onPick" />
        <template v-if="picked">
          <a-input v-model:value="uploadName" addon-before="Имя файла" :disabled="uploading" />
          <a-textarea v-model:value="notes" :rows="2" :maxlength="2000" :disabled="uploading"
            placeholder="Что нового (необязательно)" />
          <a-progress v-if="uploading" :percent="progress" size="small" />
          <div class="flex gap-2">
            <a-button type="primary" :loading="uploading" @click="upload">
              Загрузить · {{ sizeMb(picked.size) }}
            </a-button>
          </div>
        </template>
      </div>
    </section>

    <section v-if="files.length > 1" class="mt-6">
      <a-collapse ghost>
        <a-collapse-panel key="manage" header="Удалить старые версии">
          <ul class="m-0 flex list-none flex-col gap-1 p-0">
            <li v-for="f in files" :key="f.name" class="flex items-center justify-between gap-2 text-sm">
              <span class="min-w-0 break-all">{{ f.name }}</span>
              <a-popconfirm title="Удалить эту версию?" ok-text="Удалить" cancel-text="Отмена" @confirm="remove(f)">
                <a-button size="small" danger type="text" :loading="deleting === f.name">Удалить</a-button>
              </a-popconfirm>
            </li>
          </ul>
        </a-collapse-panel>
      </a-collapse>
    </section>
  </div>
</template>
