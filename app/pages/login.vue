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
      (e instanceof Error ? e.message : "Sign in failed. Check credentials.");
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div
    class="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-4 py-10 sm:px-6"
  >
    <div class="w-full max-w-md">
      <h1 class="mb-1 text-center text-2xl font-semibold text-neutral-900">
        Cooker CRM
      </h1>
      <p class="mb-8 text-center text-sm text-neutral-500">
        Sign in with your account
      </p>

      <form
        class="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8"
        @submit.prevent="onSubmit"
      >
        <div class="space-y-4">
          <div>
            <label
              for="phone"
              class="mb-1.5 block text-xs font-medium uppercase tracking-wide text-neutral-500"
              >Phone</label
            >
            <input
              id="phone"
              v-model="phone"
              type="tel"
              name="phone"
              autocomplete="tel"
              inputmode="tel"
              required
              class="w-full rounded-lg border border-neutral-200 px-3 py-2.5 text-sm text-neutral-900 outline-none ring-primary/30 transition placeholder:text-neutral-400 focus:border-primary focus:ring-2"
              placeholder="Phone number"
            />
          </div>
          <div>
            <label
              for="password"
              class="mb-1.5 block text-xs font-medium uppercase tracking-wide text-neutral-500"
              >Password</label
            >
            <input
              id="password"
              v-model="password"
              type="password"
              name="password"
              autocomplete="current-password"
              required
              class="w-full rounded-lg border border-neutral-200 px-3 py-2.5 text-sm text-neutral-900 outline-none ring-primary/30 transition placeholder:text-neutral-400 focus:border-primary focus:ring-2"
            />
          </div>
        </div>

        <p
          v-if="errorMsg"
          class="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {{ errorMsg }}
        </p>

        <button
          type="submit"
          class="mt-6 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="pending"
        >
          {{ pending ? "Signing in…" : "Sign in" }}
        </button>
      </form>
    </div>
  </div>
</template>
