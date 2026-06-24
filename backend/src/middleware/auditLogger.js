const prisma = require("../config/prisma");

/**
 * Writes an append-only audit log entry.
 *
 * IMPORTANT: `metadata` must NEVER contain vote content or anything that
 * could link a voter to their choice (FR9.3). Only pass event-level facts
 * (e.g. { electionId }), never candidate selections.
 *
 * @param {Object} params
 * @param {number|null} params.actorUserId
 * @param {string} params.actionType   e.g. "user.verified", "vote.cast_event"
 * @param {string} [params.targetType]
 * @param {number} [params.targetId]
 * @param {import('express').Request} [params.req]  used to extract ip/user-agent
 * @param {Object} [params.metadata]
 */
async function logAction({ actorUserId = null, actionType, targetType = null, targetId = null, req = null, metadata = null }) {
  await prisma.auditLog.create({
    data: {
      actorUserId,
      actionType,
      targetType,
      targetId,
      ipAddress: req ? req.ip : null,
      userAgent: req ? req.headers["user-agent"] : null,
      metadata: metadata || undefined,
    },
  });
}

module.exports = { logAction };
