const { z } = require("zod");

const publishSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Confirmation code must be 6 digits."),
});

module.exports = { publishSchema };
