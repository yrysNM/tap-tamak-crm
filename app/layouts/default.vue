<template>
  <div class="min-h-screen bg-white">
    <nav
      class="border-b border-neutral-200 bg-white px-4 py-3 sm:px-6 md:px-8"
      aria-label="Main"
    >
      <ul class="flex flex-wrap items-center gap-1 sm:gap-2">
        <li>
          <NuxtLink
            to="/"
            class="rounded-lg px-3 py-2 text-sm text-neutral-600 no-underline transition hover:bg-neutral-50 hover:text-neutral-900"
            exact-active-class="bg-primary/10 font-medium text-primary"
          >
            Dashboard
          </NuxtLink>
        </li>
        <li>
          <NuxtLink
            to="/gallery"
            class="rounded-lg px-3 py-2 text-sm text-neutral-600 no-underline transition hover:bg-neutral-50 hover:text-neutral-900"
            exact-active-class="bg-primary/10 font-medium text-primary"
          >
            Gallery
          </NuxtLink>
        </li>
        <li>
          <NuxtLink
            to="/verification"
            class="rounded-lg px-3 py-2 text-sm text-neutral-600 no-underline transition hover:bg-neutral-50 hover:text-neutral-900"
            exact-active-class="bg-primary/10 font-medium text-primary"
          >
            Verification
          </NuxtLink>
        </li>
      </ul>
    </nav>
    <slot />
  </div>
</template>
