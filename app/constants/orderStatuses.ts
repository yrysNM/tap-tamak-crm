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
