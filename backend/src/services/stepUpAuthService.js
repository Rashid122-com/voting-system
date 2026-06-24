const prisma = require("../config/prisma");
const { generateOtp } = require("../utils/otp");
const { hashToken, verifyToken } = require("../utils/hash");
const { sendStepUpCodeEmail } = require("./emailService");

const STEP_UP_EXPIRY_MINUTES = 10;

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// FR12.5 - sensitive admin actions (publishing results, deleting an
// election) require a freshly confirmed code, not just an active session.
// This is intentionally a separate, short-lived credential from the JWT.
async function requestStepUpCode({ userId, purpose, to, req }) {
  const otp = generateOtp();
  const otpHash = await hashToken(otp);
  const expiresAt = new Date(Date.now() + STEP_UP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.stepUpAuthCode.create({ data: { userId, otpHash, purpose, expiresAt } });
  await sendStepUpCodeEmail({ userId, to, otp, purpose });

  return { message: "A confirmation code has been sent to your email." };
}

async function verifyStepUpCode({ userId, purpose, code }) {
  const candidates = await prisma.stepUpAuthCode.findMany({
    where: { userId, purpose, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });

  for (const candidate of candidates) {
    // eslint-disable-next-line no-await-in-loop
    if (await verifyToken(code, candidate.otpHash)) {
      await prisma.stepUpAuthCode.update({ where: { id: candidate.id }, data: { usedAt: new Date() } });
      return true;
    }
  }

  throw httpError("Invalid or expired confirmation code.", 401);
}

module.exports = { requestStepUpCode, verifyStepUpCode };
