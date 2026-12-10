<script setup lang="ts">
/** Brand theme for all Ant Design components (blue from the logo). */
const theme = {
  token: {
    colorPrimary: "#0d6a99",
    colorLink: "#0d6a99",
    borderRadius: 10,
    controlHeight: 38,
    fontFamily: "inherit",
  },
};
</script>

<template>
  <div class="min-h-screen bg-white">
    <NuxtRouteAnnouncer />
    <a-config-provider :theme="theme">
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </a-config-provider>
  </div>
</template>
