export const ORDER_STATUSES = [
  "AWAITING_COOK_ACCEPTANCE",
  "AWAITING_PAYMENT",
  "PENDING",
  "CONFIRMED",
  "COOKING",
  "READY",
  "ON_THE_WAY",
  "DELIVERED",
  // "CANCELLED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type OrderForStatusChange = {
  id: string;
  orderNumber: string;
  status: string;
};

export function formatOrderStatusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}
