type QueueSummary = { waiting: number; overdue: number; reviewMinutes: number };

const POLL_MS = 30_000;

/**
 * Receipts waiting for the operator, polled from the API for the sidebar badge, the tab title
 * and a browser notification when a new receipt arrives. Shared across the app; start() once in the layout.
 */
export function usePaymentReviewQueue() {
  const summary = useState<QueueSummary>("payment-review-queue", () => ({ waiting: 0, overdue: 0, reviewMinutes: 15 }));
  const permission = useState<NotificationPermission | "unsupported">("payment-review-permission", () => "unsupported");
  const { fetchWithAuthRetry } = useAuthedApiFetch();
  const base = useApiBase();

  async function refresh(): Promise<void> {
    try {
      const res = await fetchWithAuthRetry<unknown>(`${base.value}/api/v1/crm/orders/payment-review/summary`);
      const data = (crmUnwrap<Record<string, unknown>>(res) ?? {}) as Record<string, unknown>;
      const next: QueueSummary = {
        waiting: Number(data.waiting) || 0,
        overdue: Number(data.overdue) || 0,
        reviewMinutes: Number(data.reviewMinutes) || 15,
      };
      const grew = next.waiting > summary.value.waiting;
      summary.value = next;
      if (grew) notifyNewReceipt(next.waiting);
      updateTitle(next.waiting);
    } catch {
      // Not signed in or offline: keep the last numbers.
    }
  }

  function notifyNewReceipt(waiting: number) {
    if (permission.value !== "granted" || document.visibilityState === "visible") return;
    new Notification("Новый чек на проверку", {
      body: `Ждут проверки: ${waiting}. Сверьте поступление в Kaspi Pay.`,
      tag: "payment-review",
    });
  }

  function updateTitle(waiting: number) {
    const clean = document.title.replace(/^\(\d+\)\s*/, "");
    document.title = waiting > 0 ? `(${waiting}) ${clean}` : clean;
  }

  async function requestPermission() {
    if (permission.value === "unsupported") return;
    permission.value = await Notification.requestPermission();
  }

  function start() {
    if (import.meta.server) return () => {};
    permission.value = "Notification" in window ? Notification.permission : "unsupported";
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" || permission.value === "granted") void refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }

  return { summary, permission, refresh, requestPermission, start };
}
