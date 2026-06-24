import client from "./client";

// ── Elections ──────────────────────────────────────────────────────────────
export const createElection = (payload) =>
  client.post("/admin/elections", payload).then((r) => r.data);

export const updateElection = (id, payload) =>
  client.patch(`/admin/elections/${id}`, payload).then((r) => r.data);

export const deleteElection = (id) =>
  client.delete(`/admin/elections/${id}`).then((r) => r.data);

export const transitionStatus = (id, status) =>
  client.patch(`/admin/elections/${id}/status`, { status }).then((r) => r.data);

// ── Positions ──────────────────────────────────────────────────────────────
export const createPosition = (electionId, payload) =>
  client.post(`/admin/elections/${electionId}/positions`, payload).then((r) => r.data);

export const updatePosition = (id, payload) =>
  client.patch(`/admin/positions/${id}`, payload).then((r) => r.data);

// ── Nominations ────────────────────────────────────────────────────────────
export const listNominationsForAdmin = (electionId) =>
  client.get(`/admin/elections/${electionId}/nominations`).then((r) => r.data);

export const approveNomination = (id) =>
  client.patch(`/admin/nominations/${id}/approve`).then((r) => r.data);

export const rejectNomination = (id, rejectionReason) =>
  client.patch(`/admin/nominations/${id}/reject`, { rejectionReason }).then((r) => r.data);

// ── Tally & Publish ────────────────────────────────────────────────────────
export const tallyElection = (id) =>
  client.post(`/admin/elections/${id}/tally`).then((r) => r.data);

export const requestPublishCode = (id) =>
  client.post(`/admin/elections/${id}/publish/request-code`).then((r) => r.data);

export const publishResults = (id, code) =>
  client.post(`/admin/elections/${id}/publish`, { code }).then((r) => r.data);

// ── Dashboard ──────────────────────────────────────────────────────────────
export const getDashboardOverview = () =>
  client.get("/admin/dashboard/overview").then((r) => r.data);

export const getTurnout = (electionId) =>
  client.get(`/admin/dashboard/turnout/${electionId}`).then((r) => r.data);

// ── Audit ──────────────────────────────────────────────────────────────────
export const getAuditLogs = (params = {}) =>
  client.get("/admin/audit-logs", { params }).then((r) => r.data);

// ── Security ───────────────────────────────────────────────────────────────
export const getSecurityFlags = () =>
  client.get("/admin/security/flags").then((r) => r.data);

export const unlockUser = (userId) =>
  client.post(`/admin/security/unlock/${userId}`).then((r) => r.data);

// ── Reports ────────────────────────────────────────────────────────────────
// Returns the Axios response directly so the caller can handle the blob/text.
export const exportReport = (params) =>
  client.get("/admin/reports/export", { params, responseType: "blob" });
