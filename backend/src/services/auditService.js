const prisma = require("../config/prisma");

// FR9.4 — admin can filter by election/target, action type, and date range.
// Read-only by design: there is no update/delete path anywhere near this
// file, matching FR9.2 (audit logs are append-only at the application layer).
async function listAuditLogs({ actionType, targetType, targetId, actorUserId, from, to, page, pageSize }) {
  const where = {};
  if (actionType) where.actionType = actionType;
  if (targetType) where.targetType = targetType;
  if (targetId) where.targetId = targetId;
  if (actorUserId) where.actorUserId = actorUserId;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = from;
    if (to) where.createdAt.lte = to;
  }

  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: { actor: { select: { id: true, fullName: true, universityEmail: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { total, page, pageSize, logs };
}

module.exports = { listAuditLogs };
