/**
 * Run with: node tests/resultService.test.js
 * Mocks ../config/prisma via the require-cache injection trick (see
 * voteService.test.js for the full explanation).
 */
const assert = require("assert");

const prismaPath = require.resolve("../src/config/prisma");

let state;

function resetState() {
  state = {
    election: {
      id: 1,
      title: "Student Council 2026",
      status: "VOTING",
      votingEnd: new Date(Date.now() - 1000 * 60), // already ended
    },
    positions: [
      {
        id: 10,
        title: "President",
        nominations: [
          { id: 50, status: "APPROVED" },
          { id: 51, status: "APPROVED" },
        ],
      },
    ],
    votes: [],
    results: [],
    eligibility: [{ electionId: 1, userId: 100, user: { id: 100, universityEmail: "a@uni.edu" } }],
    auditLogs: [],
    notifications: [],
  };
}

const fakePrisma = {
  election: {
    findUnique: async ({ where }) => (where.id === state.election.id ? { ...state.election } : null),
    update: async ({ where, data }) => {
      Object.assign(state.election, data);
      return { ...state.election };
    },
  },
  position: {
    findMany: async ({ where }) =>
      state.positions
        .filter((p) => true) // single election in this fixture
        .map((p) => ({ ...p, nominations: p.nominations.filter((n) => n.status === "APPROVED") })),
  },
  vote: {
    groupBy: async ({ where }) => {
      const matching = state.votes.filter(
        (v) => v.electionId === where.electionId && v.positionId === where.positionId
      );
      const counts = new Map();
      for (const v of matching) {
        counts.set(v.candidateNominationId, (counts.get(v.candidateNominationId) || 0) + 1);
      }
      return [...counts.entries()].map(([candidateNominationId, count]) => ({
        candidateNominationId,
        _count: { _all: count },
      }));
    },
  },
  result: {
    deleteMany: async () => {
      state.results = [];
      return { count: 0 };
    },
    create: async ({ data }) => {
      state.results.push({ ...data });
      return data;
    },
    findFirst: async ({ where }) => state.results.find((r) => r.electionId === where.electionId) || null,
    findMany: async ({ where }) =>
      state.results
        .filter((r) => r.electionId === where.electionId)
        .map((r) => ({
          ...r,
          position: state.positions.find((p) => p.id === r.positionId),
          candidateNomination:
            r.candidateNominationId === null
              ? null
              : { user: { fullName: `Candidate ${r.candidateNominationId}` } },
        })),
    updateMany: async ({ where, data }) => {
      let count = 0;
      state.results.forEach((r) => {
        if (r.electionId === where.electionId) {
          Object.assign(r, data);
          count++;
        }
      });
      return { count };
    },
  },
  voterEligibility: {
    findMany: async () => state.eligibility,
  },
  auditLog: {
    create: async ({ data }) => {
      state.auditLogs.push(data);
      return data;
    },
  },
  notification: {
    create: async ({ data }) => {
      state.notifications.push(data);
      return data;
    },
  },
  $transaction: async (arg) => {
    if (typeof arg === "function") return arg(fakePrisma);
    return Promise.all(arg);
  },
};

require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: fakePrisma };

// emailService talks to a real SMTP transporter at module load time via
// nodemailer.createTransport - that's fine (createTransport doesn't connect
// eagerly), but sendMail would try a real network call. Stub it out so
// publish-results tests don't hang waiting on a fake SMTP host.
const emailServicePath = require.resolve("../src/services/emailService");
require.cache[emailServicePath] = {
  id: emailServicePath,
  filename: emailServicePath,
  loaded: true,
  exports: {
    sendResultsPublishedEmail: async () => {
      state.notifications.push({ type: "RESULTS_PUBLISHED" });
    },
  },
};

const resultService = require("../src/services/resultService");

let passed = 0;
let failed = 0;

async function test(name, fn) {
  resetState();
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.log(`  FAIL  ${name}`);
    console.log(`        ${err.message}`);
  }
}

(async () => {
  console.log("resultService tests\n");

  await test("refuses to tally before voting has ended", async () => {
    state.election.votingEnd = new Date(Date.now() + 1000 * 60 * 60);
    await assert.rejects(
      resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null }),
      /has not ended/
    );
  });

  await test("counts votes correctly, including zero-vote candidates", async () => {
    state.votes = [
      { electionId: 1, positionId: 10, candidateNominationId: 50 },
      { electionId: 1, positionId: 10, candidateNominationId: 50 },
      // candidate 51 gets zero votes - groupBy alone wouldn't return it
    ];

    await resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null });

    const r50 = state.results.find((r) => r.candidateNominationId === 50);
    const r51 = state.results.find((r) => r.candidateNominationId === 51);
    assert.strictEqual(r50.voteCount, 2);
    assert.strictEqual(r51.voteCount, 0);
  });

  await test("counts abstain votes separately from candidates", async () => {
    state.positions[0].allowAbstain = true;
    state.votes = [
      { electionId: 1, positionId: 10, candidateNominationId: 50 },
      { electionId: 1, positionId: 10, candidateNominationId: null },
      { electionId: 1, positionId: 10, candidateNominationId: null },
    ];

    await resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null });

    const abstainRow = state.results.find((r) => r.candidateNominationId === null);
    assert.strictEqual(abstainRow.voteCount, 2);
  });

  await test("flags a tie at the top instead of silently picking a winner", async () => {
    state.votes = [
      { electionId: 1, positionId: 10, candidateNominationId: 50 },
      { electionId: 1, positionId: 10, candidateNominationId: 51 },
    ];

    const { tiesFlagged } = await resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null });

    assert.strictEqual(tiesFlagged.length, 1);
    assert.deepStrictEqual(tiesFlagged[0].candidateNominationIds.sort(), [50, 51]);
  });

  await test("produces the same tally hash for the same underlying votes", async () => {
    state.votes = [
      { electionId: 1, positionId: 10, candidateNominationId: 50 },
      { electionId: 1, positionId: 10, candidateNominationId: 50 },
      { electionId: 1, positionId: 10, candidateNominationId: 51 },
    ];

    const first = await resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null });
    const second = await resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null });

    assert.strictEqual(first.tallyHash, second.tallyHash);
    assert.strictEqual(first.tallyHash.length, 64); // sha256 hex digest
  });

  await test("produces a different hash when the votes actually differ", async () => {
    state.votes = [{ electionId: 1, positionId: 10, candidateNominationId: 50 }];
    const a = await resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null });

    state.votes.push({ electionId: 1, positionId: 10, candidateNominationId: 51 });
    const b = await resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null });

    assert.notStrictEqual(a.tallyHash, b.tallyHash);
  });

  await test("refuses to publish before a tally has been run", async () => {
    state.election.status = "CLOSED";
    await assert.rejects(
      resultService.publishResults({ electionId: 1, actorUserId: 1, req: null }),
      /Run the tally/
    );
  });

  await test("voters are blocked from results until published; admins are not", async () => {
    state.votes = [{ electionId: 1, positionId: 10, candidateNominationId: 50 }];
    await resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null });

    await assert.rejects(
      resultService.getResults({ electionId: 1, user: { id: 100, role: "VOTER" } }),
      /not been published/
    );

    const adminView = await resultService.getResults({ electionId: 1, user: { id: 1, role: "ADMIN" } });
    assert.ok(adminView.length > 0);
  });

  await test("publishing sets status to PUBLISHED and stamps every result row", async () => {
    state.votes = [{ electionId: 1, positionId: 10, candidateNominationId: 50 }];
    await resultService.tallyElection({ electionId: 1, actorUserId: 1, req: null });
    state.election.status = "CLOSED";

    await resultService.publishResults({ electionId: 1, actorUserId: 1, req: null });

    assert.strictEqual(state.election.status, "PUBLISHED");
    assert.ok(state.results.every((r) => r.publishedAt));

    const voterView = await resultService.getResults({ electionId: 1, user: { id: 100, role: "VOTER" } });
    assert.ok(voterView.length > 0);
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
