export const STATUS_META = {
  DRAFT: { label: "Draft", tone: "neutral" },
  NOMINATION: { label: "Nominations open", tone: "warn" },
  VOTING: { label: "Voting open", tone: "verified" },
  CLOSED: { label: "Closed — tallying", tone: "neutral" },
  PUBLISHED: { label: "Results published", tone: "verified" },
};

export function statusMeta(status) {
  return STATUS_META[status] || { label: status, tone: "neutral" };
}
