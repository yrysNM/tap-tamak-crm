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

export function formatPaymentStatusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

export function isPaymentStatus(value: string): value is PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(value);
}
