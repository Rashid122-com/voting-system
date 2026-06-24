export const NOMINATION_STATUS_META = {
  PENDING: { label: "Pending review", tone: "warn" },
  APPROVED: { label: "Approved", tone: "verified" },
  REJECTED: { label: "Rejected", tone: "neutral" },
};

export function nominationStatusMeta(status) {
  return NOMINATION_STATUS_META[status] || { label: status, tone: "neutral" };
}
