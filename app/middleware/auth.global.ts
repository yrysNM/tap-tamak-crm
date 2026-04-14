export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return;

  const { accessToken } = useAuth();

  if (to.path === "/login") {
    if (accessToken.value) {
      return navigateTo("/");
    }
    return;
  }

  if (!accessToken.value) {
    return navigateTo("/login");
  }
});
