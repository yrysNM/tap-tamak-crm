export const PAYMENT_STATUSES = [
  "PENDING",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
  "REFUNDED",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type OrderForPaymentStatusChange = {
  id: string;
  orderNumber: string;
  paymentStatus: string;
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "В ожидании",
  PROCESSING: "В обработке",
  COMPLETED: "Завершён",
  FAILED: "Ошибка",
  REFUNDED: "Возвращён",
};

export function formatPaymentStatusLabel(status: string): string {
  if (isPaymentStatus(status)) return PAYMENT_STATUS_LABELS[status];
  return status.replace(/_/g, " ");
}

export function isPaymentStatus(value: string): value is PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(value);
}

/**
 * Payment statuses an operator may set from the current one. Mirrors
 * ADMIN_PAYMENT_STATUS_TRANSITIONS in the API. REFUNDED is only accepted
 * for a cancelled order. A mistake can be undone: COMPLETED back to
 * PENDING/PROCESSING/FAILED (only while the cook has not started; the order
 * then waits for payment again) and REFUNDED back to COMPLETED.
 */
export const PAYMENT_STATUS_NEXT: Record<PaymentStatus, readonly PaymentStatus[]> = {
  PENDING: ["PROCESSING", "COMPLETED", "FAILED"],
  PROCESSING: ["COMPLETED", "FAILED", "PENDING"],
  FAILED: ["PROCESSING", "COMPLETED", "PENDING"],
  COMPLETED: ["REFUNDED", "PENDING", "PROCESSING", "FAILED"],
  REFUNDED: ["COMPLETED"],
};

/** Order statuses in which a confirmed payment may still be taken back. */
const PAYMENT_UNDO_ORDER_STATUSES = ["AWAITING_COOK_ACCEPTANCE", "PENDING", "CANCELLED"];

export function nextPaymentStatuses(current: string, orderStatus: string): readonly PaymentStatus[] {
  if (!isPaymentStatus(current)) return [];
  return PAYMENT_STATUS_NEXT[current].filter((s) => {
    if (s === "REFUNDED") return orderStatus === "CANCELLED";
    if (current === "COMPLETED") return PAYMENT_UNDO_ORDER_STATUSES.includes(orderStatus);
    return true;
  });
}

/** True when the change takes back a confirmed payment or a refund. */
export function isPaymentRollback(from: string, to: string): boolean {
  return (from === "COMPLETED" && to !== "REFUNDED") || (from === "REFUNDED" && to === "COMPLETED");
}
