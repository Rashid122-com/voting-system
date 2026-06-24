const { z } = require("zod");

// FR9.4 — filter by election (via targetType/targetId), action type, date range.
const listAuditLogsQuerySchema = z.object({
  actionType: z.string().trim().max(100).optional(),
  targetType: z.string().trim().max(50).optional(),
  targetId: z.coerce.number().int().positive().optional(),
  actorUserId: z.coerce.number().int().positive().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(200).optional().default(50),
});

module.exports = { listAuditLogsQuerySchema };
