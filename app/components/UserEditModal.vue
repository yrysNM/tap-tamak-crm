<script setup lang="ts">
export type CrmUserRow = {
  id: string;
  phone: string;
  email: string | null;
  firstName: string;
  lastName: string | null;
  role: string;
  isActive: boolean;
  imageUrl: string | null;
  /** Set when the person has a cook profile. */
  cookId: string | null;
  businessName: string;
  /** null when the person is not a cook. */
  dishesCount: number | null;
  menusCount: number | null;
};

const props = defineProps<{
  open: boolean;
  user: CrmUserRow | null;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  success: [];
}>();

const { fetchWithAuthRetry } = useAuthedApiFetch();
const base = useApiBase();

const firstName = ref("");
const lastName = ref("");
const isActive = ref(true);
const newPassword = ref("");
const savingProfile = ref(false);
const savingPassword = ref(false);
const uploadingImage = ref(false);
const error = ref("");
const passwordError = ref("");
const passwordSuccess = ref("");
const imageError = ref("");
const imagePreview = ref<string | null>(null);
const imageInputRef = ref<HTMLInputElement | null>(null);

const modalOpen = computed({
  get: () => props.open,
  set: (value: boolean) => emit("update:open", value),
});

const displayName = computed(() => {
  const u = props.user;
  if (!u) return "";
  return [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.phone;
});

const fullImageUrl = computed(() => {
  const url = imagePreview.value ?? props.user?.imageUrl;
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${base.value}${url.startsWith("/") ? url : `/${url}`}`;
});

function userUrl(suffix = "") {
  const id = props.user?.id;
  if (!id) return "";
  return `${base.value}/api/v1/crm/users/${encodeURIComponent(id)}${suffix}`;
}

function apiErrorMessage(e: unknown, fallback: string): string {
  if (e && typeof e === "object" && "data" in e) {
    const d = (e as {
      data?: { message?: string; error?: string | string[] };
    }).data;
    if (typeof d?.message === "string" && d.message.trim()) return d.message;
    if (Array.isArray(d?.error)) {
      const joined = d.error.map(String).filter(Boolean).join(". ");
      if (joined) return joined;
    }
    if (typeof d?.error === "string" && d.error.trim()) return d.error;
  }
  if (e instanceof Error && e.message.trim()) return e.message;
  return fallback;
}

function resetForm() {
  error.value = "";
  passwordError.value = "";
  passwordSuccess.value = "";
  imageError.value = "";
  newPassword.value = "";
  imagePreview.value = props.user?.imageUrl ?? null;
  firstName.value = props.user?.firstName ?? "";
  lastName.value = props.user?.lastName ?? "";
  isActive.value = props.user?.isActive ?? true;
}

watch(
  () => [props.open, props.user?.id] as const,
  ([open]) => {
    if (open) resetForm();
  },
);

function close() {
  modalOpen.value = false;
  error.value = "";
  passwordError.value = "";
  passwordSuccess.value = "";
  imageError.value = "";
}

async function saveProfile() {
  if (!props.user?.id) {
    error.value = "Пользователь не выбран.";
    return;
  }

  savingProfile.value = true;
  error.value = "";
  try {
    await fetchWithAuthRetry(userUrl(), {
      method: "PATCH",
      body: {
        firstName: firstName.value.trim(),
        lastName: lastName.value.trim() || null,
        isActive: isActive.value,
      },
    });
    emit("success");
    close();
  } catch (e) {
    error.value = apiErrorMessage(e, "Не удалось обновить пользователя.");
  } finally {
    savingProfile.value = false;
  }
}

async function savePassword() {
  if (!props.user?.id) {
    passwordError.value = "Пользователь не выбран.";
    return;
  }
  if (newPassword.value.length < 6) {
    passwordError.value = "Пароль должен быть не короче 6 символов.";
    return;
  }

  savingPassword.value = true;
  passwordError.value = "";
  passwordSuccess.value = "";
  try {
    await fetchWithAuthRetry(userUrl("/password"), {
      method: "PATCH",
      body: { newPassword: newPassword.value.trim() },
    });
    newPassword.value = "";
    passwordError.value = "";
    passwordSuccess.value = "Пароль успешно обновлён.";
    emit("success");
  } catch (e) {
    passwordSuccess.value = "";
    passwordError.value = apiErrorMessage(e, "Не удалось сменить пароль.");
  } finally {
    savingPassword.value = false;
  }
}

function onPickImage() {
  imageInputRef.value?.click();
}

async function onImageSelected(event: Event) {
  const input = event.target as HTMLInputElement | null;
  const file = input?.files?.[0];
  if (!file || !props.user?.id) return;

  uploadingImage.value = true;
  imageError.value = "";
  try {
    const form = new FormData();
    form.append("image", file);
    const res = await fetchWithAuthRetry<{ data?: { imageUrl?: string }; imageUrl?: string }>(
      userUrl("/profile-image"),
      {
        method: "PATCH",
        body: form,
      },
    );
    const payload = (res as { data?: { imageUrl?: string } }).data ?? res;
    const nextUrl =
      typeof payload.imageUrl === "string" ? payload.imageUrl : null;
    if (nextUrl) {
      imagePreview.value = nextUrl;
    }
    emit("success");
  } catch (e) {
    imageError.value = apiErrorMessage(e, "Не удалось загрузить фото.");
  } finally {
    uploadingImage.value = false;
    if (input) input.value = "";
  }
}
</script>

<template>
  <a-modal v-model:open="modalOpen" title="Редактировать пользователя" width="560px" :destroy-on-close="true"
    @cancel="close">
    <p v-if="user" class="mb-4 text-sm text-neutral-600">
      <span class="font-medium text-neutral-900">{{ displayName }}</span>
      <span class="text-neutral-400"> · </span>
      <span class="text-neutral-500">{{ user.phone }}</span>
      <span class="text-neutral-400"> · </span>
      <span class="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
        {{ user.role }}
      </span>
    </p>

    <a-alert v-if="error" type="error" :message="error" show-icon class="mb-4" />

    <div class="mb-6 flex items-center gap-4">
      <div
        class="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 text-lg font-semibold text-neutral-500">
        <img v-if="fullImageUrl" :src="fullImageUrl" alt="" class="size-full object-cover" />
        <span v-else>{{ (user?.firstName?.[0] ?? "?").toUpperCase() }}</span>
      </div>
      <div>
        <input ref="imageInputRef" type="file" class="hidden" accept="image/png,image/jpeg,image/webp"
          @change="onImageSelected" />
        <a-button :loading="uploadingImage" :disabled="!user" @click="onPickImage">
          Загрузить фото
        </a-button>
        <p v-if="imageError" class="mt-2 text-xs text-red-600">{{ imageError }}</p>
      </div>
    </div>

    <a-form layout="vertical" @submit.prevent="saveProfile">
      <div class="grid gap-0 sm:grid-cols-2 sm:gap-3">
        <a-form-item label="Имя" required>
          <a-input v-model:value="firstName" :disabled="savingProfile || !user" />
        </a-form-item>
        <a-form-item label="Фамилия">
          <a-input v-model:value="lastName" :disabled="savingProfile || !user" />
        </a-form-item>
      </div>

      <a-form-item label="Статус">
        <a-switch v-model:checked="isActive" :disabled="savingProfile || !user" checked-children="Активен"
          un-checked-children="Заблокирован" />
      </a-form-item>
    </a-form>

    <a-divider />

    <a-form layout="vertical" @submit.prevent="savePassword">
      <a-form-item label="Новый пароль">
        <a-input-password v-model:value="newPassword" placeholder="Минимум 6 символов"
          :disabled="savingPassword || !user" />
      </a-form-item>
      <a-alert v-if="passwordSuccess" type="success" :message="passwordSuccess" show-icon class="mb-3" />
      <a-alert v-if="passwordError" type="error" :message="passwordError" show-icon class="mb-3" />
      <a-button html-type="button" type="primary" :loading="savingPassword" :disabled="!user || !newPassword.trim()"
        @click="savePassword">
        Сменить пароль
      </a-button>
    </a-form>

    <template #footer>
      <a-button :disabled="savingProfile" @click="close">Отмена</a-button>
      <a-button type="primary" :loading="savingProfile" :disabled="!user" @click="saveProfile">
        Сохранить
      </a-button>
    </template>
  </a-modal>
</template>
