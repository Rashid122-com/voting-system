/**
 * Mocks ../config/prisma by injecting a fake module directly into Node's
 * require cache (keyed by resolved absolute path), so every file that does
 * `require("../config/prisma")` - voteService.js AND auditLogger.js - gets
 * the same fake client without needing a real Postgres connection or a
 * generated Prisma client.
 *
 * Run with: node tests/voteService.test.js
 */
const path = require("path");
const assert = require("assert");

const prismaPath = require.resolve("../src/config/prisma");

let state;

function resetState() {
  state = {
    election: {
      id: 1,
      status: "VOTING",
      votingStart: new Date(Date.now() - 1000 * 60 * 60),
      votingEnd: new Date(Date.now() + 1000 * 60 * 60),
    },
    positions: [
      { id: 10, electionId: 1, title: "President", allowAbstain: false },
      { id: 11, electionId: 1, title: "VP", allowAbstain: true },
    ],
    nominations: [
      { id: 50, electionId: 1, positionId: 10, status: "APPROVED" },
      { id: 51, electionId: 1, positionId: 11, status: "APPROVED" },
    ],
    eligibility: { electionId: 1, userId: 100, isEligible: true, hasVoted: false },
    votesWritten: [],
    auditLogs: [],
  };
}

const fakePrisma = {
  election: {
    findUnique: async ({ where }) => (where.id === state.election.id ? { ...state.election } : null),
  },
  voterEligibility: {
    findUnique: async ({ where }) => {
      const key = where.electionId_userId;
      if (key.electionId === state.eligibility.electionId && key.userId === state.eligibility.userId) {
        return { ...state.eligibility };
      }
      return null;
    },
    updateMany: async ({ where, data }) => {
      const matches =
        where.electionId === state.eligibility.electionId &&
        where.userId === state.eligibility.userId &&
        where.hasVoted === state.eligibility.hasVoted &&
        where.isEligible === state.eligibility.isEligible;

      if (!matches) return { count: 0 };

      state.eligibility = { ...state.eligibility, ...data };
      return { count: 1 };
    },
  },
  position: {
    findMany: async ({ where }) => state.positions.filter((p) => p.electionId === where.electionId),
  },
  candidateNomination: {
    findFirst: async ({ where }) =>
      state.nominations.find(
        (n) =>
          n.id === where.id &&
          n.positionId === where.positionId &&
          n.electionId === where.electionId &&
          n.status === where.status
      ) || null,
  },
  vote: {
    createMany: async ({ data }) => {
      state.votesWritten.push(...data);
      return { count: data.length };
    },
  },
  auditLog: {
    create: async ({ data }) => {
      state.auditLogs.push(data);
      return data;
    },
  },
  $transaction: async (fn) => fn(fakePrisma),
};

// Inject before voteService (or auditLogger) ever requires the real module.
require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: fakePrisma,
};

const voteService = require("../src/services/voteService");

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
  console.log("voteService tests\n");

  await test("rejects voting when election is not in VOTING status", async () => {
    state.election.status = "NOMINATION";
    await assert.rejects(
      voteService.castVote({ electionId: 1, userId: 100, selections: [], req: null }),
      /not currently open/
    );
  });

  await test("rejects an ineligible voter", async () => {
    state.eligibility.isEligible = false;
    await assert.rejects(
      voteService.castVote({
        electionId: 1,
        userId: 100,
        selections: [
          { positionId: 10, candidateNominationId: 50 },
          { positionId: 11, candidateNominationId: 51 },
        ],
        req: null,
      }),
      /not eligible/
    );
  });

  await test("rejects a voter who has already voted", async () => {
    state.eligibility.hasVoted = true;
    await assert.rejects(
      voteService.castVote({
        electionId: 1,
        userId: 100,
        selections: [
          { positionId: 10, candidateNominationId: 50 },
          { positionId: 11, candidateNominationId: 51 },
        ],
        req: null,
      }),
      /already voted/
    );
  });

  await test("rejects an incomplete ballot (missing a position)", async () => {
    await assert.rejects(
      voteService.castVote({
        electionId: 1,
        userId: 100,
        selections: [{ positionId: 10, candidateNominationId: 50 }],
        req: null,
      }),
      /every position/
    );
  });

  await test("rejects abstain on a position where it isn't allowed", async () => {
    await assert.rejects(
      voteService.castVote({
        electionId: 1,
        userId: 100,
        selections: [
          { positionId: 10, candidateNominationId: null },
          { positionId: 11, candidateNominationId: 51 },
        ],
        req: null,
      }),
      /Abstaining is not allowed/
    );
  });

  await test("rejects a candidate that doesn't belong to the stated position", async () => {
    await assert.rejects(
      voteService.castVote({
        electionId: 1,
        userId: 100,
        selections: [
          { positionId: 10, candidateNominationId: 51 }, // 51 belongs to position 11
          { positionId: 11, candidateNominationId: 50 },
        ],
        req: null,
      }),
      /not valid for this ballot/
    );
  });

  await test("accepts a valid full ballot, allows abstain where permitted", async () => {
    const result = await voteService.castVote({
      electionId: 1,
      userId: 100,
      selections: [
        { positionId: 10, candidateNominationId: 50 },
        { positionId: 11, candidateNominationId: null },
      ],
      req: null,
    });
    assert.strictEqual(result.message, "Your vote has been recorded.");
  });

  await test("writes votes with NO user_id / voter-identifying field at all", async () => {
    await voteService.castVote({
      electionId: 1,
      userId: 100,
      selections: [
        { positionId: 10, candidateNominationId: 50 },
        { positionId: 11, candidateNominationId: 51 },
      ],
      req: null,
    });

    assert.strictEqual(state.votesWritten.length, 2);
    for (const vote of state.votesWritten) {
      const keys = Object.keys(vote);
      assert.ok(!keys.includes("userId"), `vote row leaked a userId field: ${keys.join(", ")}`);
    }
  });

  await test("flips has_voted to true after a successful cast", async () => {
    await voteService.castVote({
      electionId: 1,
      userId: 100,
      selections: [
        { positionId: 10, candidateNominationId: 50 },
        { positionId: 11, candidateNominationId: 51 },
      ],
      req: null,
    });
    assert.strictEqual(state.eligibility.hasVoted, true);
    assert.ok(state.eligibility.votedAt instanceof Date);
  });

  await test("audit log records the cast EVENT but never the chosen candidate", async () => {
    await voteService.castVote({
      electionId: 1,
      userId: 100,
      selections: [
        { positionId: 10, candidateNominationId: 50 },
        { positionId: 11, candidateNominationId: 51 },
      ],
      req: null,
    });

    assert.strictEqual(state.auditLogs.length, 1);
    const log = state.auditLogs[0];
    assert.strictEqual(log.actionType, "vote.cast_event");
    const serialized = JSON.stringify(log);
    assert.ok(!serialized.includes("50") && !serialized.includes("51"), "audit log leaked a candidate nomination id");
  });

  await test("a second cast attempt by the same voter is rejected (no double voting)", async () => {
    const validSelections = [
      { positionId: 10, candidateNominationId: 50 },
      { positionId: 11, candidateNominationId: 51 },
    ];

    await voteService.castVote({ electionId: 1, userId: 100, selections: validSelections, req: null });

    await assert.rejects(
      voteService.castVote({ electionId: 1, userId: 100, selections: validSelections, req: null }),
      /already voted/
    );

    assert.strictEqual(state.votesWritten.length, 2, "only the first cast should have written votes");
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
