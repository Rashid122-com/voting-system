const prisma = require("../config/prisma");
const { logAction } = require("../middleware/auditLogger");
const { tallyElection } = require("../services/resultService");

const CHECK_INTERVAL_MS = 60 * 1000;

// FR4.4 / FR4.5 - voting opens and closes purely on the schedule set at
// election creation, with no manual override needed mid-election.
// FR8.1 - tallying is triggered the moment (and only the moment) a
// VOTING election's window actually ends.
async function runOnce() {
  const now = new Date();

  const toOpen = await prisma.election.findMany({
    where: { status: "NOMINATION", votingStart: { lte: now } },
  });

  for (const election of toOpen) {
    // eslint-disable-next-line no-await-in-loop
    await prisma.election.update({ where: { id: election.id }, data: { status: "VOTING" } });
    // eslint-disable-next-line no-await-in-loop
    await logAction({
      actorUserId: null, // system-triggered, not an admin action
      actionType: "election.status_changed",
      targetType: "election",
      targetId: election.id,
      metadata: { from: "NOMINATION", to: "VOTING", trigger: "scheduler" },
    });
  }

  const toClose = await prisma.election.findMany({
    where: { status: "VOTING", votingEnd: { lte: now } },
  });

  for (const election of toClose) {
    // eslint-disable-next-line no-await-in-loop
    await prisma.election.update({ where: { id: election.id }, data: { status: "CLOSED" } });
    // eslint-disable-next-line no-await-in-loop
    await logAction({
      actorUserId: null,
      actionType: "election.status_changed",
      targetType: "election",
      targetId: election.id,
      metadata: { from: "VOTING", to: "CLOSED", trigger: "scheduler" },
    });

    try {
      // eslint-disable-next-line no-await-in-loop
      await tallyElection({ electionId: election.id, actorUserId: null, req: null });
    } catch (err) {
      // An admin can always re-run POST /admin/elections/:id/tally
      // manually if the automatic run fails for any reason.
      // eslint-disable-next-line no-console
      console.error(`Auto-tally failed for election ${election.id}:`, err.message);
    }
  }
}

function startElectionScheduler() {
  runOnce().catch((err) => console.error("Election scheduler tick failed:", err.message));
  return setInterval(() => {
    runOnce().catch((err) => console.error("Election scheduler tick failed:", err.message));
  }, CHECK_INTERVAL_MS);
}

module.exports = { startElectionScheduler, runOnce };
