const { z } = require("zod");

const createNominationSchema = z.object({
  positionId: z.number().int().positive(),
  manifesto: z.string().trim().max(3000).optional(),
  photoUrl: z.string().url().optional(),
});

const rejectNominationSchema = z.object({
  rejectionReason: z.string().trim().min(3).max(500),
});

module.exports = { createNominationSchema, rejectNominationSchema };
