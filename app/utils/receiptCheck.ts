/** Automatic receipt check sent by the API in `order.receiptCheck`. A hint for the operator, never proof of payment. */
export type ReceiptCheck = {
  verdict: "LOOKS_OK" | "CHECK" | "SUSPICIOUS" | "UNREADABLE" | "NOT_CHECKED";
  amount: "MATCH" | "TOTAL" | "MISMATCH" | "NOT_FOUND";
  recipient: "MATCH" | "MISMATCH" | "UNKNOWN";
  time: "OK" | "BEFORE_ORDER" | "NOT_FOUND";
  amountsFound: number[];
  expectedAmount: number;
  receiptNumber: string | null;
  paidAt: string | null;
  duplicateOrderNumbers: string[];
  reasons: string[];
  engine: "pdf" | "ocr" | "none";
  checkedAt: string;
};

export const RECEIPT_VERDICT_VIEW: Record<ReceiptCheck["verdict"], { label: string; color: string }> = {
  LOOKS_OK: { label: "Чек похож на верный", color: "green" },
  CHECK: { label: "Сверить вручную", color: "gold" },
  SUSPICIOUS: { label: "Подозрительный чек", color: "red" },
  UNREADABLE: { label: "Чек не прочитан", color: "default" },
  NOT_CHECKED: { label: "Без автопроверки", color: "default" },
};

export function asReceiptCheck(raw: unknown): ReceiptCheck | null {
  if (!raw || typeof raw !== "object") return null;
  const v = (raw as { verdict?: unknown }).verdict;
  return typeof v === "string" && v in RECEIPT_VERDICT_VIEW ? (raw as ReceiptCheck) : null;
}

/** True once the review window (`receiptReviewDueAt` from the API) has passed. */
export function isReviewOverdue(dueAt: unknown, now = Date.now()): boolean {
  if (typeof dueAt !== "string" || !dueAt) return false;
  const t = Date.parse(dueAt);
  return Number.isFinite(t) && t < now;
}

/** Minutes since the review window ended, for "просрочено N мин". */
export function overdueMinutes(dueAt: unknown, now = Date.now()): number {
  if (typeof dueAt !== "string") return 0;
  const t = Date.parse(dueAt);
  return Number.isFinite(t) ? Math.max(0, Math.round((now - t) / 60_000)) : 0;
}
