const crypto = require("crypto");
const prisma = require("../config/prisma");
const { logAction } = require("../middleware/auditLogger");
const { sendResultsPublishedEmail } = require("./emailService");

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// FR8.1 - tallying only ever runs once the voting window has genuinely
// ended, whether triggered by the scheduler or by an admin's manual call.
// FR8.2 - counts come only from the anonymized `votes` table.
// FR8.3 - a single SHA-256 hash over the whole deterministic result set is
// stored alongside the numbers, so any later tampering with the `results`
// rows themselves is detectable.
// FR8.6 - ties at the top of a position are flagged, never auto-resolved.
async function tallyElection({ electionId, actorUserId, req }) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw httpError("Election not found.", 404);

  if (election.status !== "VOTING" && election.status !== "CLOSED") {
    throw httpError("Election has not reached its voting phase yet.", 409);
  }
  if (new Date() < election.votingEnd) {
    throw httpError("Voting has not ended yet — cannot tally.", 409);
  }

  if (election.status === "VOTING") {
    await prisma.election.update({ where: { id: electionId }, data: { status: "CLOSED" } });
  }

  const positions = await prisma.position.findMany({
    where: { electionId },
    include: { nominations: { where: { status: "APPROVED" } } },
  });

  const tallyByPosition = [];
  const tiesFlagged = [];

  for (const position of positions) {
    // eslint-disable-next-line no-await-in-loop
    const counts = await prisma.vote.groupBy({
      by: ["candidateNominationId"],
      where: { electionId, positionId: position.id },
      _count: { _all: true },
    });
    const countMap = new Map(counts.map((c) => [c.candidateNominationId, c._count._all]));

    // Every approved candidate appears even at zero votes - groupBy only
    // returns rows that received at least one vote.
    const rows = position.nominations.map((nom) => ({
      candidateNominationId: nom.id,
      voteCount: countMap.get(nom.id) || 0,
    }));

    const abstainCount = countMap.get(null) || 0;
    if (abstainCount > 0) {
      rows.push({ candidateNominationId: null, voteCount: abstainCount });
    }

    tallyByPosition.push({ positionId: position.id, rows });

    const candidateRows = rows.filter((r) => r.candidateNominationId !== null);
    if (candidateRows.length > 0) {
      const max = Math.max(...candidateRows.map((r) => r.voteCount));
      const tiedAtTop = candidateRows.filter((r) => r.voteCount === max);
      if (max > 0 && tiedAtTop.length > 1) {
        tiesFlagged.push({
          positionId: position.id,
          positionTitle: position.title,
          candidateNominationIds: tiedAtTop.map((r) => r.candidateNominationId),
          voteCount: max,
        });
      }
    }
  }

  const canonical = JSON.stringify(
    tallyByPosition
      .map((p) => ({
        positionId: p.positionId,
        rows: [...p.rows].sort((a, b) => (a.candidateNominationId ?? -1) - (b.candidateNominationId ?? -1)),
      }))
      .sort((a, b) => a.positionId - b.positionId)
  );
  const tallyHash = crypto.createHash("sha256").update(canonical).digest("hex");
  const computedAt = new Date();

  await prisma.$transaction(async (tx) => {
    // Re-running a tally (e.g. after fixing a data issue) replaces the
    // previous result rows rather than stacking duplicates.
    await tx.result.deleteMany({ where: { electionId } });

    for (const p of tallyByPosition) {
      for (const row of p.rows) {
        // eslint-disable-next-line no-await-in-loop
        await tx.result.create({
          data: {
            electionId,
            positionId: p.positionId,
            candidateNominationId: row.candidateNominationId,
            voteCount: row.voteCount,
            tallyHash,
            computedAt,
          },
        });
      }
    }
  });

  await logAction({
    actorUserId,
    actionType: "election.tallied",
    targetType: "election",
    targetId: electionId,
    metadata: { tallyHash, tiesFlaggedCount: tiesFlagged.length },
    req,
  });

  return { tallyHash, computedAt, tiesFlagged };
}

// FR8.5 - voters only ever see results after the explicit publish step;
// admins can see the raw tally as soon as it exists, for review purposes.
async function getResults({ electionId, user }) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw httpError("Election not found.", 404);

  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  if (election.status !== "PUBLISHED" && !isAdmin) {
    throw httpError("Results have not been published yet.", 403);
  }

  const results = await prisma.result.findMany({
    where: { electionId },
    include: {
      position: true,
      candidateNomination: { include: { user: { select: { fullName: true } } } },
    },
    orderBy: [{ positionId: "asc" }, { voteCount: "desc" }],
  });

  return results.map((r) => ({
    positionId: r.positionId,
    positionTitle: r.position.title,
    candidateNominationId: r.candidateNominationId,
    candidateName: r.candidateNomination ? r.candidateNomination.user.fullName : "Abstain",
    voteCount: r.voteCount,
    tallyHash: r.tallyHash,
    publishedAt: r.publishedAt,
  }));
}

// FR8.4 / FR12.5 - the caller (controller) must have already verified a
// step-up code before this runs; this function itself just enforces the
// data preconditions (closed + already tallied).
async function publishResults({ electionId, actorUserId, req }) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw httpError("Election not found.", 404);

  if (election.status !== "CLOSED") {
    throw httpError("Election must be closed and tallied before publishing.", 409);
  }

  const existingResult = await prisma.result.findFirst({ where: { electionId } });
  if (!existingResult) {
    throw httpError("Run the tally before publishing results.", 409);
  }

  const publishedAt = new Date();

  await prisma.$transaction([
    prisma.result.updateMany({ where: { electionId }, data: { publishedAt } }),
    prisma.election.update({ where: { id: electionId }, data: { status: "PUBLISHED" } }),
  ]);

  await logAction({
    actorUserId,
    actionType: "election.results_published",
    targetType: "election",
    targetId: electionId,
    req,
  });

  const eligibleVoters = await prisma.voterEligibility.findMany({
    where: { electionId },
    include: { user: { select: { id: true, universityEmail: true } } },
  });

  for (const ve of eligibleVoters) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await sendResultsPublishedEmail({
        userId: ve.user.id,
        to: ve.user.universityEmail,
        electionTitle: election.title,
      });
    } catch (err) {
      // Already recorded as a FAILED Notification row - don't let one
      // bad email address undo an otherwise-successful publish.
    }
  }

  return { message: "Results published.", publishedAt };
}

module.exports = { tallyElection, getResults, publishResults };
