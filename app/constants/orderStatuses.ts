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
 * Statuses an operator may move an order to from its current status (one step
 * forward in the normal flow). Mirrors ADMIN_ORDER_STATUS_TRANSITIONS in the
 * API, which rejects anything else. Cancelling has its own button (needs a reason).
 */
export const ORDER_STATUS_NEXT: Record<OrderStatus, readonly OrderStatus[]> = {
  AWAITING_PAYMENT: [],
  AWAITING_COOK_ACCEPTANCE: ["COOKING"],
  PENDING: ["COOKING"],
  COOKING: ["READY"],
  READY: ["ON_THE_WAY"],
  ON_THE_WAY: ["DELIVERED"],
  DELIVERED: ["CONFIRMED"],
  CONFIRMED: [],
  CANCELLED: [],
};

export function nextOrderStatuses(current: string): readonly OrderStatus[] {
  return isOrderStatus(current) ? ORDER_STATUS_NEXT[current] : [];
}
