<template>
  <div class="flex min-h-screen flex-col bg-[#f7f5f0] lg:flex-row">
    <AppSidebarNav />
    <div class="min-w-0 flex-1 bg-white rounded-t-3xl m-4 lg:shadow-sm">
      <slot />
    </div>
  </div>
</template>
