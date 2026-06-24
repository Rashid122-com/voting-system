const { z } = require("zod");

const updateRoleSchema = z.object({
  role: z.enum(["VOTER", "CANDIDATE", "ADMIN", "SUPER_ADMIN"]),
});

const listUsersQuerySchema = z.object({
  role: z.enum(["VOTER", "CANDIDATE", "ADMIN", "SUPER_ADMIN"]).optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  isVerified: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});

module.exports = { updateRoleSchema, listUsersQuerySchema };
