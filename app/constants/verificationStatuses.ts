export const VERIFICATION_STATUSES = [
  "PENDING",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  PENDING: "В ожидании",
  UNDER_REVIEW: "На проверке",
  APPROVED: "Одобрено",
  REJECTED: "Отклонено",
};

export function formatVerificationStatusLabel(status: string): string {
  if (isVerificationStatus(status)) return VERIFICATION_STATUS_LABELS[status];
  return status.replace(/_/g, " ");
}

export function isVerificationStatus(value: string): value is VerificationStatus {
  return (VERIFICATION_STATUSES as readonly string[]).includes(value);
}
