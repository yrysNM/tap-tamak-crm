export default defineNuxtPlugin(() => {
  const raw = localStorage.getItem("tap_crm_auth");
  if (!raw) return;
  try {
    const p = JSON.parse(raw) as {
      accessToken?: string;
      refreshToken?: string;
      user?: { id: string; firstName: string; role: string };
    };
    if (p.accessToken && p.refreshToken && p.user) {
      useAuth().setSession({
        accessToken: p.accessToken,
        refreshToken: p.refreshToken,
        user: p.user,
      });
    }
  } catch {
    localStorage.removeItem("tap_crm_auth");
  }
});
