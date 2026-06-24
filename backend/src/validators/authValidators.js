const { z } = require("zod");

const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN || "university.edu.pk";

// Reusable university-email rule, kept here so the domain restriction is
// defined once and applied consistently everywhere an email is accepted.
const universityEmail = z
  .string()
  .email()
  .max(254)
  .refine((val) => val.toLowerCase().endsWith(`@${allowedDomain.toLowerCase()}`), {
    message: `Email must be a university address (@${allowedDomain})`,
  });

const registerSchema = z.object({
  universityEmail,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  fullName: z.string().trim().min(1).max(150),
  departmentId: z.number().int().positive().optional(),
  batchYear: z.number().int().min(1990).max(2100).optional(),
});

const verifySchema = z.object({
  universityEmail,
  otp: z.string().length(6, "OTP must be 6 digits"),
});

const resendVerificationSchema = z.object({
  universityEmail,
});

const loginSchema = z.object({
  universityEmail,
  password: z.string().min(1, "Password is required"),
});

module.exports = {
  registerSchema,
  verifySchema,
  resendVerificationSchema,
  loginSchema,
};
