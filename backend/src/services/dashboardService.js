const prisma = require("../config/prisma");
const { toCsv } = require("../utils/csv");

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// FR10.1 — real-time turnout: counts only, never identities tied to a
// candidate choice (that information doesn't exist anywhere in this query).
async function getTurnout(electionId) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw httpError("Election not found.", 404);

  const [eligibleCount, votedCount] = await Promise.all([
    prisma.voterEligibility.count({ where: { electionId, isEligible: true } }),
    prisma.voterEligibility.count({ where: { electionId, isEligible: true, hasVoted: true } }),
  ]);

  const turnoutPercentage = eligibleCount > 0 ? Math.round((votedCount / eligibleCount) * 10000) / 100 : 0;

  return {
    electionId,
    status: election.status,
    eligibleCount,
    votedCount,
    turnoutPercentage,
  };
}

// FR10.2 / FR10.3 — every election's lifecycle stage + headline numbers in
// one call, so a single dashboard screen can drive multiple concurrent
// elections.
async function getOverview() {
  const elections = await prisma.election.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { positions: true, nominations: true } } },
  });

  return Promise.all(
    elections.map(async (e) => {
      const [eligibleCount, votedCount] = await Promise.all([
        prisma.voterEligibility.count({ where: { electionId: e.id, isEligible: true } }),
        prisma.voterEligibility.count({ where: { electionId: e.id, isEligible: true, hasVoted: true } }),
      ]);

      return {
        id: e.id,
        title: e.title,
        status: e.status,
        nominationStart: e.nominationStart,
        nominationEnd: e.nominationEnd,
        votingStart: e.votingStart,
        votingEnd: e.votingEnd,
        positionCount: e._count.positions,
        nominationCount: e._count.nominations,
        eligibleCount,
        votedCount,
      };
    })
  );
}

// FR10.5 — turnout export. This is identity + has_voted only, which is
// exactly what voter_eligibility already stores; it never touches the
// votes table, so it can't leak who chose what.
async function exportTurnoutCsv(electionId) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw httpError("Election not found.", 404);

  const rows = await prisma.voterEligibility.findMany({
    where: { electionId },
    include: { user: { select: { fullName: true, universityEmail: true } } },
    orderBy: { userId: "asc" },
  });

  const flat = rows.map((r) => ({
    userId: r.userId,
    fullName: r.user.fullName,
    universityEmail: r.user.universityEmail,
    isEligible: r.isEligible,
    hasVoted: r.hasVoted,
    votedAt: r.votedAt,
  }));

  return toCsv(flat, ["userId", "fullName", "universityEmail", "isEligible", "hasVoted", "votedAt"]);
}

// FR10.5 — audit export, optionally scoped to one election via targetType
// + targetId. Capped at 5000 rows per export; for anything larger an admin
// should filter by date range first via /admin/audit-logs.
async function exportAuditCsv({ electionId } = {}) {
  const where = electionId ? { targetType: "election", targetId: electionId } : {};

  const logs = await prisma.auditLog.findMany({
    where,
    include: { actor: { select: { fullName: true, universityEmail: true } } },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });

  const flat = logs.map((l) => ({
    createdAt: l.createdAt,
    actionType: l.actionType,
    actorName: l.actor ? l.actor.fullName : "system",
    actorEmail: l.actor ? l.actor.universityEmail : "",
    targetType: l.targetType,
    targetId: l.targetId,
    ipAddress: l.ipAddress,
  }));

  return toCsv(flat, ["createdAt", "actionType", "actorName", "actorEmail", "targetType", "targetId", "ipAddress"]);
}

module.exports = { getTurnout, getOverview, exportTurnoutCsv, exportAuditCsv };
