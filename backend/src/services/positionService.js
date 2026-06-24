const prisma = require("../config/prisma");
const { logAction } = require("../middleware/auditLogger");

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// FR6.5 - once an election leaves DRAFT, its ballot structure locks. Every
// write in this file goes through this guard first.
async function ensureElectionEditable(electionId) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw httpError("Election not found.", 404);
  if (election.status !== "DRAFT") {
    throw httpError("Positions can only be changed while the election is in draft.", 409);
  }
  return election;
}

async function addPosition({ electionId, title, displayOrder, allowAbstain, actorUserId, req }) {
  await ensureElectionEditable(electionId);

  const position = await prisma.position.create({
    data: {
      electionId,
      title,
      displayOrder: displayOrder ?? 0,
      allowAbstain: !!allowAbstain,
    },
  });

  await logAction({
    actorUserId,
    actionType: "position.created",
    targetType: "position",
    targetId: position.id,
    req,
  });

  return position;
}

async function updatePosition({ positionId, data, actorUserId, req }) {
  const position = await prisma.position.findUnique({ where: { id: positionId } });
  if (!position) throw httpError("Position not found.", 404);

  await ensureElectionEditable(position.electionId);

  const updated = await prisma.position.update({ where: { id: positionId }, data });

  await logAction({
    actorUserId,
    actionType: "position.updated",
    targetType: "position",
    targetId: positionId,
    req,
  });

  return updated;
}

async function listPositions({ electionId }) {
  return prisma.position.findMany({ where: { electionId }, orderBy: { displayOrder: "asc" } });
}

module.exports = { addPosition, updatePosition, listPositions };
