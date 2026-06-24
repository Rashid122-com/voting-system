const { z } = require("zod");

const eligibilityCriteriaSchema = z
  .object({
    departmentIds: z.array(z.number().int().positive()).optional(),
    batchYears: z.array(z.number().int().min(1990).max(2100)).optional(),
  })
  .default({});

const createElectionSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    description: z.string().max(2000).optional(),
    nominationStart: z.coerce.date(),
    nominationEnd: z.coerce.date(),
    votingStart: z.coerce.date(),
    votingEnd: z.coerce.date(),
    eligibilityCriteria: eligibilityCriteriaSchema,
  })
  .refine((d) => d.nominationStart < d.nominationEnd, {
    message: "Nomination start must be before nomination end.",
    path: ["nominationEnd"],
  })
  .refine((d) => d.nominationEnd <= d.votingStart, {
    message: "Voting must start on or after nomination ends.",
    path: ["votingStart"],
  })
  .refine((d) => d.votingStart < d.votingEnd, {
    message: "Voting start must be before voting end.",
    path: ["votingEnd"],
  });

// Partial update - cross-field date ordering isn't re-validated here since
// updates are only ever allowed while status === DRAFT (enforced in the
// service layer); the admin can fix any field independently before launch.
const updateElectionSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().max(2000).optional(),
  nominationStart: z.coerce.date().optional(),
  nominationEnd: z.coerce.date().optional(),
  votingStart: z.coerce.date().optional(),
  votingEnd: z.coerce.date().optional(),
  eligibilityCriteria: eligibilityCriteriaSchema.optional(),
});

// DRAFT and PUBLISHED are deliberately excluded: DRAFT is only the creation
// state, and PUBLISHED is only reachable via the dedicated publish endpoint
// in the tallying module (FR8.4 - publishing is a distinct, reviewed step).
const statusTransitionSchema = z.object({
  status: z.enum(["NOMINATION", "VOTING", "CLOSED"]),
});

const createPositionSchema = z.object({
  title: z.string().trim().min(1).max(150),
  displayOrder: z.number().int().min(0).optional(),
  allowAbstain: z.boolean().optional(),
});

const updatePositionSchema = createPositionSchema.partial();

module.exports = {
  eligibilityCriteriaSchema,
  createElectionSchema,
  updateElectionSchema,
  statusTransitionSchema,
  createPositionSchema,
  updatePositionSchema,
};
