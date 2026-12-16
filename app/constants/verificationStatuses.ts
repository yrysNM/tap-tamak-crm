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

/**
 * Verification statuses an operator may set from the current one. Mirrors
 * ADMIN_VERIFICATION_STATUS_TRANSITIONS in the API: an approved cook can only
 * be rejected, never sent back to "pending".
 */
export const VERIFICATION_STATUS_NEXT: Record<VerificationStatus, readonly VerificationStatus[]> = {
  PENDING: ["UNDER_REVIEW", "APPROVED", "REJECTED"],
  UNDER_REVIEW: ["APPROVED", "REJECTED"],
  APPROVED: ["REJECTED"],
  REJECTED: ["UNDER_REVIEW", "APPROVED"],
};

export function nextVerificationStatuses(current: string): readonly VerificationStatus[] {
  return isVerificationStatus(current) ? VERIFICATION_STATUS_NEXT[current] : [];
}
