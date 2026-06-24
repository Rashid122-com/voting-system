const prisma = require("../config/prisma");
const { logAction } = require("../middleware/auditLogger");
const { sendNominationResultEmail } = require("./emailService");

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// FR5.1/5.2 - applications are only accepted while the election is in its
// NOMINATION status AND inside the nomination time window. Checking both
// (not just the status flag) means a stale status doesn't quietly extend
// the window if the scheduled auto-close job hasn't run yet.
async function applyForNomination({ electionId, positionId, userId, manifesto, photoUrl, req }) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw httpError("Election not found.", 404);

  const now = new Date();
  if (election.status !== "NOMINATION" || now < election.nominationStart || now > election.nominationEnd) {
    throw httpError("Nominations are not currently open for this election.", 409);
  }

  const position = await prisma.position.findFirst({ where: { id: positionId, electionId } });
  if (!position) throw httpError("Position not found for this election.", 404);

  const eligibility = await prisma.voterEligibility.findUnique({
    where: { electionId_userId: { electionId, userId } },
  });
  if (!eligibility || !eligibility.isEligible) {
    throw httpError("You are not eligible to apply for this election.", 403);
  }

  let nomination;
  try {
    nomination = await prisma.candidateNomination.create({
      data: { electionId, positionId, userId, manifesto, photoUrl },
    });
  } catch (err) {
    if (err.code === "P2002") {
      // Unique constraint on (electionId, positionId, userId) - FR5.6
      throw httpError("You've already applied for this position.", 409);
    }
    throw err;
  }

  await logAction({
    actorUserId: userId,
    actionType: "nomination.applied",
    targetType: "candidate_nomination",
    targetId: nomination.id,
    req,
  });

  return nomination;
}

async function listMyNominations({ electionId, userId }) {
  return prisma.candidateNomination.findMany({
    where: { electionId, userId },
    include: { position: true },
    orderBy: { createdAt: "desc" },
  });
}

async function listNominationsForAdmin({ electionId }) {
  return prisma.candidateNomination.findMany({
    where: { electionId },
    include: {
      position: true,
      user: { select: { id: true, fullName: true, universityEmail: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

async function getNominationOrThrow(id) {
  const nomination = await prisma.candidateNomination.findUnique({
    where: { id },
    include: { position: true, user: true, election: true },
  });
  if (!nomination) throw httpError("Nomination not found.", 404);
  return nomination;
}

// FR5.4 - admin review only makes sense while nominations are still open;
// once voting starts the ballot (and the approved candidate list) is locked.
function ensureReviewable(nomination) {
  if (nomination.status !== "PENDING") {
    throw httpError("This nomination has already been reviewed.", 409);
  }
  if (nomination.election.status !== "NOMINATION") {
    throw httpError("Nominations can only be reviewed while the election is in its nomination phase.", 409);
  }
}

async function approveNomination({ nominationId, actorUserId, req }) {
  const nomination = await getNominationOrThrow(nominationId);
  ensureReviewable(nomination);

  const updated = await prisma.candidateNomination.update({
    where: { id: nominationId },
    data: { status: "APPROVED", reviewedBy: actorUserId, reviewedAt: new Date() },
  });

  await logAction({
    actorUserId,
    actionType: "nomination.approved",
    targetType: "candidate_nomination",
    targetId: nominationId,
    req,
  });

  try {
    await sendNominationResultEmail({
      userId: nomination.userId,
      to: nomination.user.universityEmail,
      approved: true,
      positionTitle: nomination.position.title,
    });
  } catch (err) {
    // Failure already recorded as a FAILED Notification row; don't fail
    // the approval itself over an email delivery problem.
  }

  return updated;
}

async function rejectNomination({ nominationId, rejectionReason, actorUserId, req }) {
  const nomination = await getNominationOrThrow(nominationId);
  ensureReviewable(nomination);

  const updated = await prisma.candidateNomination.update({
    where: { id: nominationId },
    data: {
      status: "REJECTED",
      rejectionReason,
      reviewedBy: actorUserId,
      reviewedAt: new Date(),
    },
  });

  await logAction({
    actorUserId,
    actionType: "nomination.rejected",
    targetType: "candidate_nomination",
    targetId: nominationId,
    metadata: { rejectionReason },
    req,
  });

  try {
    await sendNominationResultEmail({
      userId: nomination.userId,
      to: nomination.user.universityEmail,
      approved: false,
      positionTitle: nomination.position.title,
      rejectionReason,
    });
  } catch (err) {
    // Same reasoning as approveNomination - don't fail the action over email.
  }

  return updated;
}

module.exports = {
  applyForNomination,
  listMyNominations,
  listNominationsForAdmin,
  approveNomination,
  rejectNomination,
};
