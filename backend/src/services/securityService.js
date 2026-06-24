const prisma = require("../config/prisma");
const { logAction } = require("../middleware/auditLogger");

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Thresholds are deliberately simple/explainable rather than a full ML
// pipeline — appropriate for the FYP's scope (FR12.3). Computed on read
// from data that's already being captured correctly elsewhere (login
// attempts, audit logs, account lockouts), rather than a separate
// always-running detector.
const FAILED_LOGIN_THRESHOLD_24H = 10;
const REGISTRATION_THRESHOLD_24H = 5;

async function getFlags() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const failedLoginGroups = await prisma.loginAttempt.groupBy({
    by: ["ipAddress"],
    where: { success: false, attemptedAt: { gte: since }, ipAddress: { not: null } },
    _count: { _all: true },
  });
  const suspiciousLoginIps = failedLoginGroups
    .filter((g) => g._count._all >= FAILED_LOGIN_THRESHOLD_24H)
    .map((g) => ({ ipAddress: g.ipAddress, failedAttempts: g._count._all }))
    .sort((a, b) => b.failedAttempts - a.failedAttempts);

  const registrationGroups = await prisma.auditLog.groupBy({
    by: ["ipAddress"],
    where: { actionType: "user.registered", createdAt: { gte: since }, ipAddress: { not: null } },
    _count: { _all: true },
  });
  const suspiciousRegistrationIps = registrationGroups
    .filter((g) => g._count._all >= REGISTRATION_THRESHOLD_24H)
    .map((g) => ({ ipAddress: g.ipAddress, registrations: g._count._all }))
    .sort((a, b) => b.registrations - a.registrations);

  // FR12.4 — repeated lockouts surface here as a standing flag rather than
  // a push alert, which is a reasonable read-only equivalent for this scope.
  const lockedAccounts = await prisma.user.findMany({
    where: { isLocked: true },
    select: {
      id: true,
      fullName: true,
      universityEmail: true,
      lockedUntil: true,
      failedLoginAttempts: true,
    },
  });

  return {
    windowHours: 24,
    suspiciousLoginIps,
    suspiciousRegistrationIps,
    lockedAccounts,
  };
}

async function unlockUser({ userId, actorUserId, req }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw httpError("User not found.", 404);

  await prisma.user.update({
    where: { id: userId },
    data: { isLocked: false, failedLoginAttempts: 0, lockedUntil: null },
  });

  await logAction({
    actorUserId,
    actionType: "security.account_unlocked",
    targetType: "user",
    targetId: userId,
    req,
  });

  return { message: "Account unlocked." };
}

module.exports = { getFlags, unlockUser };
