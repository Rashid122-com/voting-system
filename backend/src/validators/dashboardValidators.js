const { z } = require("zod");

const exportQuerySchema = z.object({
  electionId: z.coerce.number().int().positive().optional(),
  type: z.enum(["turnout", "audit"]).optional().default("turnout"),
});

module.exports = { exportQuerySchema };
