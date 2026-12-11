<script setup lang="ts">
definePageMeta({
  layout: false,
});

type LoginResponse = {
  data: {
    accessToken: string;
    refreshToken: string;
    user: {
      id: string;
      firstName: string;
      role: string;
    };
  };
};

const phone = ref("");
const password = ref("");
const showPassword = ref(false);
const errorMsg = ref("");
const pending = ref(false);

const apiBase = useApiBase();
const { setSession } = useAuth();

async function onSubmit() {
  errorMsg.value = "";
  pending.value = true;
  try {
    const res = await $fetch<LoginResponse>(
      `${apiBase.value}/api/v1/auth/login`,
      {
        method: "POST",
        body: { phone: phone.value, password: password.value },
      },
    );
    setSession({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
      user: res.data.user,
    });
    await navigateTo("/");
  } catch (e: unknown) {
    const msg =
      e && typeof e === "object" && "data" in e
        ? String((e as { data?: { message?: string } }).data?.message)
        : "";
    errorMsg.value =
      msg ||
      (e instanceof Error ? e.message : "Не удалось войти. Проверьте данные для входа.");
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-4 py-10 sm:px-6">
    <div class="w-full max-w-md">
      <img src="/logo.png" alt="TapTamaq" width="96" height="96" class="mx-auto mb-4 block h-24 w-24 object-contain" />
      <h1 class="mb-1 text-center text-2xl font-semibold text-neutral-900">
        CRM для поваров
      </h1>
      <p class="mb-8 text-center text-sm text-neutral-500">
        Войдите в свой аккаунт
      </p>

      <form class="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8" @submit.prevent="onSubmit">
        <div class="space-y-4">
          <div>
            <label for="phone"
              class="mb-1.5 block text-xs font-medium uppercase tracking-wide text-neutral-500">Телефон</label>
            <input id="phone" v-model="phone" type="tel" name="phone" autocomplete="tel" inputmode="tel" required
              class="w-full rounded-lg border border-neutral-200 px-3 py-2.5 text-sm text-neutral-900 outline-none ring-primary/30 transition placeholder:text-neutral-400 focus:border-primary focus:ring-2"
              placeholder="Номер телефона" />
          </div>
          <div>
            <label for="password"
              class="mb-1.5 block text-xs font-medium uppercase tracking-wide text-neutral-500">Пароль</label>
            <div class="relative">
              <input id="password" v-model="password" :type="showPassword ? 'text' : 'password'" name="password"
                autocomplete="current-password" required
                class="w-full rounded-lg border border-neutral-200 px-3 py-2.5 pr-10 text-sm text-neutral-900 outline-none ring-primary/30 transition placeholder:text-neutral-400 focus:border-primary focus:ring-2" />
              <button type="button"
                class="absolute inset-y-0 right-0 flex items-center px-3 text-neutral-400 transition hover:text-neutral-600"
                :aria-label="showPassword ? 'Скрыть пароль' : 'Показать пароль'"
                @click="showPassword = !showPassword">
                <svg v-if="!showPassword" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"
                  class="h-4 w-4" aria-hidden="true">
                  <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4" aria-hidden="true">
                  <path
                    d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                  <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                  <path
                    d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                  <path d="m2 2 20 20" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <p v-if="errorMsg" class="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {{ errorMsg }}
        </p>

        <button type="submit"
          class="mt-6 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="pending">
          {{ pending ? "Вход…" : "Войти" }}
        </button>
      </form>
    </div>
  </div>
</template>
