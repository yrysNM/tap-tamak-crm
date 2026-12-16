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
 * for a cancelled order.
 */
export const PAYMENT_STATUS_NEXT: Record<PaymentStatus, readonly PaymentStatus[]> = {
  PENDING: ["PROCESSING", "COMPLETED", "FAILED"],
  PROCESSING: ["COMPLETED", "FAILED"],
  FAILED: ["PROCESSING", "COMPLETED"],
  COMPLETED: ["REFUNDED"],
  REFUNDED: [],
};

export function nextPaymentStatuses(current: string, orderStatus: string): readonly PaymentStatus[] {
  if (!isPaymentStatus(current)) return [];
  return PAYMENT_STATUS_NEXT[current].filter(
    (s) => s !== "REFUNDED" || orderStatus === "CANCELLED",
  );
}
