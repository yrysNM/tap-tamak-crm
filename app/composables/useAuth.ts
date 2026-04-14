export type AuthUser = {
  id: string;
  firstName: string;
  role: string;
};

const STORAGE_KEY = "tap_crm_auth";

export type AuthPayload = {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
};

type RefreshResponse = {
  data: {
    accessToken: string;
    refreshToken: string;
    user: AuthUser;
  };
};

/** Dedupe concurrent refresh calls (e.g. many 401s at once). */
let refreshInFlight: Promise<void> | null = null;

export function useAuth() {
  const apiBase = useApiBase();
  const accessToken = useState<string | null>("auth_access", () => null);
  const refreshToken = useState<string | null>("auth_refresh", () => null);
  const user = useState<AuthUser | null>("auth_user", () => null);

  function persist() {
    if (!import.meta.client) return;
    if (accessToken.value && refreshToken.value && user.value) {
      const payload: AuthPayload = {
        accessToken: accessToken.value,
        refreshToken: refreshToken.value,
        user: user.value,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  function setSession(payload: AuthPayload) {
    accessToken.value = payload.accessToken;
    refreshToken.value = payload.refreshToken;
    user.value = payload.user;
    persist();
  }

  function clearSession() {
    accessToken.value = null;
    refreshToken.value = null;
    user.value = null;
    persist();
  }

  async function logout() {
    clearSession();
    await navigateTo("/login");
  }

  /** POST `/api/v1/auth/refresh` — updates session on success. */
  async function refreshSession() {
    const rt = refreshToken.value;
    if (!rt) throw new Error("No refresh token");

    if (refreshInFlight) return refreshInFlight;

    const run = async () => {
      const res = await $fetch<RefreshResponse>(
        `${apiBase.value}/api/v1/auth/refresh`,
        {
          method: "POST",
          body: { refreshToken: rt },
        },
      );
      setSession({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
        user: res.data.user,
      });
    };

    refreshInFlight = run().finally(() => {
      refreshInFlight = null;
    });
    return refreshInFlight;
  }

  return {
    accessToken,
    refreshToken,
    user,
    setSession,
    clearSession,
    logout,
    refreshSession,
  };
}
