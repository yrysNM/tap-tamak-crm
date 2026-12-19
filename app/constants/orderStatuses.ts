export const ORDER_STATUSES = [
  "AWAITING_COOK_ACCEPTANCE",
  "AWAITING_PAYMENT",
  "PENDING",
  "CONFIRMED",
  "COOKING",
  "READY",
  "ON_THE_WAY",
  "DELIVERED",
  "CANCELLED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type OrderForStatusChange = {
  id: string;
  orderNumber: string;
  status: string;
};

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  AWAITING_COOK_ACCEPTANCE: "Ожидает принятия поваром",
  AWAITING_PAYMENT: "Ожидает оплаты",
  PENDING: "В ожидании",
  CONFIRMED: "Подтверждён",
  COOKING: "Готовится",
  READY: "Готов",
  ON_THE_WAY: "В пути",
  DELIVERED: "Доставлен",
  CANCELLED: "Отменён",
};

export function formatOrderStatusLabel(status: string): string {
  if (isOrderStatus(status)) return ORDER_STATUS_LABELS[status];
  return status.replace(/_/g, " ");
}

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

/**
 * Order flow in order. Mirrors ADMIN_ORDER_FLOW in the API, which rejects any
 * other change: forward only one step (no skipping), back to any earlier step
 * (to fix a mistake), and a cancelled order can be restored to any step but
 * "Подтверждён". Cancelling has its own button (needs a reason).
 */
export const ORDER_FLOW: readonly OrderStatus[] = [
  "AWAITING_COOK_ACCEPTANCE",
  "COOKING",
  "READY",
  "ON_THE_WAY",
  "DELIVERED",
  "CONFIRMED",
];

function flowIndex(status: string): number {
  // Legacy PENDING orders sit where AWAITING_COOK_ACCEPTANCE is.
  return ORDER_FLOW.indexOf((status === "PENDING" ? "AWAITING_COOK_ACCEPTANCE" : status) as OrderStatus);
}

export function nextOrderStatuses(current: string): readonly OrderStatus[] {
  if (current === "CANCELLED") return ORDER_FLOW.filter((s) => s !== "CONFIRMED");
  const i = flowIndex(current);
  if (i < 0) return [];
  const back = ORDER_FLOW.slice(0, i).reverse();
  const forward = ORDER_FLOW[i + 1];
  return forward ? [forward, ...back] : back;
}

/** True when `to` undoes progress: an earlier step, or a restore after a cancel. */
export function isOrderRollback(from: string, to: string): boolean {
  if (from === "CANCELLED") return true;
  const t = flowIndex(to);
  return t >= 0 && t < flowIndex(from);
}
