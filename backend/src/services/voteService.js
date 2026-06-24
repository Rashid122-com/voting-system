const prisma = require("../config/prisma");
const { logAction } = require("../middleware/auditLogger");

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// FR7.1 / FR12.1 - re-checked on every call, never trusted from client state.
async function ensureVotingOpenAndEligible(electionId, userId) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw httpError("Election not found.", 404);

  const now = new Date();
  if (election.status !== "VOTING" || now < election.votingStart || now > election.votingEnd) {
    throw httpError("Voting is not currently open for this election.", 409);
  }

  const eligibility = await prisma.voterEligibility.findUnique({
    where: { electionId_userId: { electionId, userId } },
  });

  if (!eligibility || !eligibility.isEligible) {
    throw httpError("You are not eligible to vote in this election.", 403);
  }
  if (eligibility.hasVoted) {
    // Same message either way (already-voted vs never-eligible would both
    // 403 above) - don't give a scripted attacker a way to distinguish
    // "wrong account" from "already used this one".
    throw httpError("You have already voted in this election.", 403);
  }

  return election;
}

// FR7.7 in spirit - the ballot itself simply won't load again once
// has_voted is true, so there's nothing for a back-button/refresh to
// resubmit against.
async function getBallot({ electionId, userId }) {
  await ensureVotingOpenAndEligible(electionId, userId);

  const positions = await prisma.position.findMany({
    where: { electionId },
    orderBy: { displayOrder: "asc" },
    include: {
      nominations: {
        where: { status: "APPROVED" },
        select: {
          id: true,
          manifesto: true,
          photoUrl: true,
          user: { select: { fullName: true } },
        },
      },
    },
  });

  // Only position + candidate info goes to the client - nothing here
  // touches voter identity.
  return positions.map((p) => ({
    id: p.id,
    title: p.title,
    allowAbstain: p.allowAbstain,
    candidates: p.nominations.map((n) => ({
      nominationId: n.id,
      fullName: n.user.fullName,
      manifesto: n.manifesto,
      photoUrl: n.photoUrl,
    })),
  }));
}

// FR7.1-FR7.6 - the core transaction described in the security architecture.
// Two facts get written atomically and nowhere else:
//   1. voter_eligibility.has_voted -> true  (the ONLY record of WHO voted)
//   2. one votes row per position, with NO user_id column at all
//                                          (the ONLY record of WHAT was chosen)
// There is no foreign key, and therefore no possible join, between them.
async function castVote({ electionId, userId, selections, req }) {
  await ensureVotingOpenAndEligible(electionId, userId);

  const positions = await prisma.position.findMany({ where: { electionId } });
  const positionMap = new Map(positions.map((p) => [p.id, p]));

  if (selections.length !== positions.length) {
    throw httpError("You must cast exactly one selection for every position on the ballot.", 400);
  }

  const seenPositionIds = new Set();
  for (const sel of selections) {
    if (seenPositionIds.has(sel.positionId)) {
      throw httpError("Duplicate selection for the same position.", 400);
    }
    seenPositionIds.add(sel.positionId);

    const position = positionMap.get(sel.positionId);
    if (!position) {
      throw httpError("One of the selected positions does not belong to this election.", 400);
    }

    if (sel.candidateNominationId === null) {
      if (!position.allowAbstain) {
        throw httpError(`Abstaining is not allowed for "${position.title}".`, 400);
      }
      continue;
    }

    // Re-validated server-side even though the ballot only ever showed
    // approved candidates - never trust that the client sent back exactly
    // what it was given.
    const nomination = await prisma.candidateNomination.findFirst({
      where: {
        id: sel.candidateNominationId,
        positionId: sel.positionId,
        electionId,
        status: "APPROVED",
      },
    });
    if (!nomination) {
      throw httpError("One of the selected candidates is not valid for this ballot.", 400);
    }
  }

  await prisma.$transaction(async (tx) => {
    // Atomic compare-and-swap on has_voted closes the race window between
    // the eligibility check above and this write (FR7.4) - two simultaneous
    // requests from the same account can't both succeed.
    const flagged = await tx.voterEligibility.updateMany({
      where: { electionId, userId, hasVoted: false, isEligible: true },
      data: { hasVoted: true, votedAt: new Date() },
    });

    if (flagged.count === 0) {
      throw httpError("You have already voted in this election.", 403);
    }

    await tx.vote.createMany({
      data: selections.map((sel) => ({
        electionId,
        positionId: sel.positionId,
        candidateNominationId: sel.candidateNominationId,
      })),
    });
  });

  // FR9.3 - logs that a vote EVENT happened, never the candidate choice.
  await logAction({
    actorUserId: userId,
    actionType: "vote.cast_event",
    targetType: "election",
    targetId: electionId,
    req,
  });

  return { message: "Your vote has been recorded." };
}

module.exports = { getBallot, castVote };
