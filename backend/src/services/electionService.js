const prisma = require("../config/prisma");
const { logAction } = require("../middleware/auditLogger");

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// PUBLISHED is reached only through the dedicated publish endpoint (Module 8),
// never through this generic transition function.
const ALLOWED_TRANSITIONS = {
  DRAFT: ["NOMINATION"],
  NOMINATION: ["VOTING"],
  VOTING: ["CLOSED"],
  CLOSED: [],
  PUBLISHED: [],
};

async function createElection({
  title,
  description,
  nominationStart,
  nominationEnd,
  votingStart,
  votingEnd,
  eligibilityCriteria,
  createdBy,
  req,
}) {
  const election = await prisma.election.create({
    data: {
      title,
      description,
      nominationStart,
      nominationEnd,
      votingStart,
      votingEnd,
      eligibilityCriteria: eligibilityCriteria || {},
      createdBy,
    },
  });

  await logAction({
    actorUserId: createdBy,
    actionType: "election.created",
    targetType: "election",
    targetId: election.id,
    req,
  });

  return election;
}

async function listElections({ user }) {
  if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
    return prisma.election.findMany({ orderBy: { createdAt: "desc" } });
  }

  // Voters only see elections they're eligible for (populated at the
  // NOMINATION transition), plus anything already published.
  return prisma.election.findMany({
    where: {
      OR: [{ status: "PUBLISHED" }, { voterEligibility: { some: { userId: user.id } } }],
    },
    orderBy: { createdAt: "desc" },
  });
}

async function getElectionById({ id, user }) {
  const election = await prisma.election.findUnique({
    where: { id },
    include: { positions: { orderBy: { displayOrder: "asc" } } },
  });

  if (!election) throw httpError("Election not found.", 404);

  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  if (!isAdmin && election.status === "DRAFT") {
    // Drafts aren't announced yet - treat as not found for voters, same as
    // the account-enumeration pattern used in auth.
    throw httpError("Election not found.", 404);
  }

  return election;
}

async function updateElection({ id, data, actorUserId, req }) {
  const election = await prisma.election.findUnique({ where: { id } });
  if (!election) throw httpError("Election not found.", 404);

  if (election.status !== "DRAFT") {
    throw httpError("Election can only be edited while in draft.", 409);
  }

  const updated = await prisma.election.update({ where: { id }, data });

  await logAction({
    actorUserId,
    actionType: "election.updated",
    targetType: "election",
    targetId: id,
    req,
  });

  return updated;
}

async function transitionStatus({ id, newStatus, actorUserId, req }) {
  const election = await prisma.election.findUnique({ where: { id } });
  if (!election) throw httpError("Election not found.", 404);

  const allowed = ALLOWED_TRANSITIONS[election.status] || [];
  if (!allowed.includes(newStatus)) {
    throw httpError(`Cannot move election from ${election.status} to ${newStatus}.`, 409);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.election.update({ where: { id }, data: { status: newStatus } });

    if (newStatus === "NOMINATION") {
      await populateVoterEligibility(tx, election);
    }

    return result;
  });

  await logAction({
    actorUserId,
    actionType: "election.status_changed",
    targetType: "election",
    targetId: id,
    metadata: { from: election.status, to: newStatus },
    req,
  });

  return updated;
}

// Computes the eligible-voter list once, at the moment nominations open, and
// freezes it as VoterEligibility rows. This is also the table that later
// tracks has_voted - it does NOT get touched again by criteria changes after
// this point, by design (ballot/eligibility rules lock once voting begins).
async function populateVoterEligibility(tx, election) {
  const criteria = election.eligibilityCriteria || {};
  const where = { isVerified: true, role: { in: ["VOTER", "CANDIDATE"] } };

  if (Array.isArray(criteria.departmentIds) && criteria.departmentIds.length > 0) {
    where.departmentId = { in: criteria.departmentIds };
  }
  if (Array.isArray(criteria.batchYears) && criteria.batchYears.length > 0) {
    where.batchYear = { in: criteria.batchYears };
  }

  const eligibleUsers = await tx.user.findMany({ where, select: { id: true } });
  if (eligibleUsers.length === 0) return;

  await tx.voterEligibility.createMany({
    data: eligibleUsers.map((u) => ({ electionId: election.id, userId: u.id, isEligible: true })),
    skipDuplicates: true,
  });
}

async function deleteElection({ id, actorUserId, req }) {
  const election = await prisma.election.findUnique({ where: { id } });
  if (!election) throw httpError("Election not found.", 404);

  if (election.status !== "DRAFT") {
    throw httpError("Only draft elections can be deleted.", 409);
  }

  await prisma.$transaction([
    prisma.position.deleteMany({ where: { electionId: id } }),
    prisma.election.delete({ where: { id } }),
  ]);

  await logAction({
    actorUserId,
    actionType: "election.deleted",
    targetType: "election",
    targetId: id,
    req,
  });

  return { message: "Election deleted." };
}

module.exports = {
  createElection,
  listElections,
  getElectionById,
  updateElection,
  transitionStatus,
  deleteElection,
};
