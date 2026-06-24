const prisma = require("../config/prisma");
const { hashPassword, verifyPassword, hashToken, verifyToken } = require("../utils/hash");
const { generateOtp } = require("../utils/otp");
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require("../utils/jwt");
const { sendVerificationEmail } = require("./emailService");
const { logAction } = require("../middleware/auditLogger");

const LOCKOUT_THRESHOLD = Number(process.env.ACCOUNT_LOCKOUT_THRESHOLD) || 5;
const LOCKOUT_MINUTES = Number(process.env.ACCOUNT_LOCKOUT_MINUTES) || 15;
const VERIFICATION_EXPIRY_MIN = Number(process.env.VERIFICATION_TOKEN_EXPIRY_MIN) || 15;
const RESEND_MAX_PER_HOUR = Number(process.env.RESEND_VERIFICATION_MAX_PER_HOUR) || 3;

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// --- Module 1: Registration & Email Verification (Sequence 1) ---

async function registerUser({ universityEmail, password, fullName, departmentId, batchYear, req }) {
  const existing = await prisma.user.findUnique({ where: { universityEmail } });
  if (existing) {
    // FR1.5 — block duplicate registration. Generic message: don't reveal
    // whether the email exists to avoid account enumeration.
    throw httpError("If this email is eligible, a verification email has been sent.", 200);
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      universityEmail,
      passwordHash,
      fullName,
      departmentId,
      batchYear,
      role: "VOTER",
      isVerified: false,
    },
  });

  await issueVerificationCode(user);

  await logAction({
    actorUserId: user.id,
    actionType: "user.registered",
    targetType: "user",
    targetId: user.id,
    req,
  });

  return { message: "Registration successful. Check your university email for a verification code." };
}

async function issueVerificationCode(user) {
  const otp = generateOtp();
  const otpHash = await hashToken(otp);
  const expiresAt = new Date(Date.now() + VERIFICATION_EXPIRY_MIN * 60 * 1000);

  await prisma.emailVerification.create({
    data: {
      userId: user.id,
      tokenHash: otpHash, // link-based token reuses the same hash for simplicity
      otpHash,
      purpose: "REGISTRATION",
      expiresAt,
    },
  });

  await sendVerificationEmail({ userId: user.id, to: user.universityEmail, otp });
}

async function resendVerification({ universityEmail }) {
  const user = await prisma.user.findUnique({ where: { universityEmail } });
  // Generic response either way — don't leak whether the account exists.
  const genericResponse = { message: "If this account exists and is unverified, a new code has been sent." };

  if (!user || user.isVerified) return genericResponse;

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentCount = await prisma.emailVerification.count({
    where: { userId: user.id, purpose: "REGISTRATION", createdAt: { gte: oneHourAgo } },
  });

  if (recentCount >= RESEND_MAX_PER_HOUR) {
    throw httpError("Too many verification emails requested. Please wait before trying again.", 429);
  }

  await issueVerificationCode(user);
  return genericResponse;
}

async function verifyUser({ universityEmail, otp }) {
  const user = await prisma.user.findUnique({ where: { universityEmail } });
  if (!user || user.isVerified) {
    throw httpError("Invalid or expired verification code.", 400);
  }

  const verification = await prisma.emailVerification.findFirst({
    where: { userId: user.id, purpose: "REGISTRATION", usedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (!verification || verification.expiresAt < new Date()) {
    throw httpError("Invalid or expired verification code.", 400);
  }

  const matches = await verifyToken(otp, verification.otpHash);
  if (!matches) {
    throw httpError("Invalid or expired verification code.", 400);
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { isVerified: true } }),
    prisma.emailVerification.update({ where: { id: verification.id }, data: { usedAt: new Date() } }),
  ]);

  await logAction({ actorUserId: user.id, actionType: "user.verified", targetType: "user", targetId: user.id });

  return { message: "Email verified. You can now log in." };
}

// --- Module 2: Authentication & Session Management ---

async function loginUser({ universityEmail, password, req }) {
  const user = await prisma.user.findUnique({ where: { universityEmail } });

  const recordAttempt = (success) =>
    prisma.loginAttempt.create({
      data: {
        userId: user ? user.id : null,
        emailAttempted: universityEmail,
        ipAddress: req ? req.ip : null,
        userAgent: req ? req.headers["user-agent"] : null,
        success,
      },
    });

  if (!user) {
    await recordAttempt(false);
    throw httpError("Invalid email or password.", 401);
  }

  if (user.isLocked && user.lockedUntil && user.lockedUntil > new Date()) {
    await recordAttempt(false);
    throw httpError("Account temporarily locked due to repeated failed attempts. Try again later.", 423);
  }

  if (!user.isVerified) {
    throw httpError("Please verify your university email before logging in.", 403);
  }

  const passwordOk = await verifyPassword(password, user.passwordHash);

  if (!passwordOk) {
    await recordAttempt(false);

    const newAttempts = user.failedLoginAttempts + 1;
    const shouldLock = newAttempts >= LOCKOUT_THRESHOLD;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: newAttempts,
        isLocked: shouldLock,
        lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null,
      },
    });

    if (shouldLock) {
      await logAction({
        actorUserId: user.id,
        actionType: "user.account_locked",
        targetType: "user",
        targetId: user.id,
        req,
      });
    }

    throw httpError("Invalid email or password.", 401);
  }

  // Successful login — reset failure counters, issue tokens.
  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginAttempts: 0, isLocked: false, lockedUntil: null },
  });
  await recordAttempt(true);
  await logAction({ actorUserId: user.id, actionType: "user.login", targetType: "user", targetId: user.id, req });

  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = signRefreshToken({ sub: user.id, tokenVersion: user.tokenVersion });

  return {
    accessToken,
    refreshToken,
    user: { id: user.id, fullName: user.fullName, role: user.role, universityEmail: user.universityEmail },
  };
}

async function refreshAccessToken({ refreshToken }) {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw httpError("Session expired. Please log in again.", 401);
  }

  const user = await prisma.user.findUnique({ where: { id: decoded.sub } });

  if (!user || user.isLocked || user.tokenVersion !== decoded.tokenVersion) {
    // tokenVersion mismatch means the user logged out (or was force-logged-out)
    // since this refresh token was issued.
    throw httpError("Session expired. Please log in again.", 401);
  }

  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  return { accessToken };
}

async function logoutUser({ userId }) {
  // Bumping tokenVersion immediately invalidates every refresh token issued
  // before this point, even if the client doesn't clear its cookie.
  await prisma.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
  await logAction({ actorUserId: userId, actionType: "user.logout", targetType: "user", targetId: userId });
  return { message: "Logged out." };
}

module.exports = {
  registerUser,
  resendVerification,
  verifyUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
};
