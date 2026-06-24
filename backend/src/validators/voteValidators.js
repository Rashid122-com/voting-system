const { z } = require("zod");

// candidateNominationId === null means "abstain" - only valid for positions
// where allowAbstain is true (enforced in the service layer, since that
// depends on data, not just shape).
const castVoteSchema = z.object({
  selections: z
    .array(
      z.object({
        positionId: z.number().int().positive(),
        candidateNominationId: z.number().int().positive().nullable(),
      })
    )
    .min(1, "At least one position selection is required."),
});

module.exports = { castVoteSchema };
