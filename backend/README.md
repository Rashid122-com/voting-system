# Secure Online Voting System — Backend (all 12 modules implemented)

Implements every module from the SRS: Registration & Email Verification
(1), Authentication & Session Management (2), Voter Eligibility & Role
Management (3), Election Management (4), Candidate Nomination & Approval
(5), Ballot / Position Design (6), Secure Vote Casting (7), Vote Tallying &
Publishing (8), Audit Trail viewer (9), Admin Dashboard (10),
Notifications (11), Security & Fraud Detection (12). Built directly from
the SRS / ERD / sequence diagrams / REST API design / security
architecture already agreed on.

## Setup

```bash
npm install
cp .env.example .env
# fill in DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET (32+ chars each),
# and SMTP_* values for your transactional email provider

npx prisma generate
npx prisma migrate dev --name init

npm test     # runs the vote-casting + tallying unit tests against a mocked Prisma client
npm run dev   # starts on PORT from .env, default 4000
```

The server also starts a 60-second background scheduler (`src/jobs/electionScheduler.js`)
that auto-opens voting and auto-closes + auto-tallies elections purely off
each election's configured timestamps — no manual status flip needed for
the happy path (FR4.4 / FR8.1).

> Note: `npx prisma generate` and `migrate dev` need real network access to
> download the Prisma query engine — they were not runnable inside the
> sandboxed environment this was built in (only npm/pypi/github domains are
> reachable there), so run them on your own machine before starting the server.

## What's implemented

- `POST /api/auth/register` — university-email-only registration, bcrypt
  password hashing, OTP email verification
- `POST /api/auth/verify` — confirms OTP, activates account
- `POST /api/auth/resend-verification` — rate-limited resend
- `POST /api/auth/login` — lockout after 5 failed attempts, JWT access +
  httpOnly refresh cookie
- `POST /api/auth/refresh` — rotates access token
- `POST /api/auth/logout` — invalidates the refresh token via `tokenVersion`
- `POST /api/admin/elections` — create election (admin/super admin only)
- `GET /api/elections` / `GET /api/elections/:id` — list/view (role-aware: voters only see elections they're eligible for, plus published ones)
- `PATCH /api/admin/elections/:id` — edit (only while status = DRAFT)
- `PATCH /api/admin/elections/:id/status` — DRAFT→NOMINATION (auto-populates `voter_eligibility` from the criteria), NOMINATION→VOTING, VOTING→CLOSED
- `DELETE /api/admin/elections/:id` — delete (only while DRAFT)
- `POST /api/admin/elections/:electionId/positions` / `PATCH /api/admin/positions/:id` — ballot configuration (locked once election leaves DRAFT)
- `GET /api/elections/:electionId/positions` — list positions
- `POST /api/elections/:electionId/nominations` — apply as candidate (only while election is in NOMINATION status and within the nomination window; requires the caller to already have a `voter_eligibility` row)
- `GET /api/elections/:electionId/nominations/mine` — my nomination status
- `GET /api/admin/elections/:electionId/nominations` — admin: view all nominations
- `PATCH /api/admin/nominations/:id/approve` / `PATCH /api/admin/nominations/:id/reject` — admin review (rejection requires a reason; both email the applicant)
- `POST /api/uploads/candidate-photo` — multipart upload for a nomination photo (JPEG/PNG/WEBP, 5MB max, MIME+extension checked server-side, stored under a random UUID filename, never the original name) — returns a URL to pass back as `photoUrl` on the nomination
- `GET /api/elections/:id/ballot` — fetch the live ballot (positions + approved candidates only); 404s as "not eligible" / 403s as "already voted" rather than ever revealing ballot structure to someone who shouldn't see it
- `POST /api/elections/:id/vote` — cast a vote for every position on the ballot in one atomic transaction (rate-limited to 5/min, the tightest limit in the system). The `votes` table has no column referencing the voter at all — see `tests/voteService.test.js` for an explicit test asserting this
- `POST /api/admin/elections/:id/tally` — manual tally trigger (the scheduler does this automatically once voting ends; this is the backup/re-run path). Writes one `results` row per candidate per position — including zero-vote candidates and abstain counts — plus a SHA-256 hash over the whole tally, and flags any tie at the top of a position instead of resolving it automatically
- `GET /api/elections/:id/results` — view results (admins can see a tally immediately after it runs, for review; voters only see it after publish)
- `POST /api/admin/elections/:id/publish/request-code` then `POST /api/admin/elections/:id/publish` — two-step publish requiring a freshly emailed 6-digit confirmation code (step-up auth, FR12.5), then emails every eligible voter that results are live
- `GET /api/users/me` — current user's own profile
- `GET /api/admin/users` — filterable user list (role, department, verified status, name/email search)
- `PATCH /api/admin/users/:id/role` — change a user's role (Super Admin only — a stricter bar than the general admin routes)
- `GET /api/admin/audit-logs` — filterable by action type, target, actor, and date range; this view is purely additive over the append-only `audit_logs` table — there's no edit/delete path anywhere near it
- `GET /api/admin/dashboard/turnout/:electionId` — live eligible vs. voted counts for one election
- `GET /api/admin/dashboard/overview` — every election's lifecycle stage + headline numbers in one call
- `GET /api/admin/reports/export?electionId=&type=turnout|audit` — CSV download (turnout export never touches the `votes` table, so it can't leak who chose what)
- `GET /api/notifications/mine` — a user's own notification history
- `POST /api/admin/notifications/:id/resend` — retry a failed send
- `GET /api/admin/security/flags` — IPs with unusually many failed logins or registrations in the last 24h, plus currently-locked accounts
- `POST /api/admin/security/unlock/:userId` — manually clear a lockout
- Full middleware stack: helmet, CORS whitelist, rate limiting, Zod
  validation, audit logging, centralized error handler

## Every table from the ERD is in `prisma/schema.prisma`

Including `votes` and `voter_eligibility` as two separate tables with no
shared key — the anonymity boundary from the security architecture doc is
enforced at the schema level, not just in application logic. `npm test`
exercises this directly with a mocked database (no real Postgres needed):
20 tests across two suites checking that cast votes carry zero
voter-identifying fields, that a double-vote attempt is rejected, that the
audit log for a vote event never contains the candidate that was chosen,
that tally counts are correct (including zero-vote candidates and
abstains), that the tally hash is deterministic and changes when the
underlying votes do, and that ties get flagged rather than silently
resolved.

## A note on Module 12 (Security & Fraud Detection)

The anomaly detector is intentionally a simple, explainable read-over-
existing-data query (grouping `login_attempts` and `audit_logs` by IP over
a rolling 24h window) rather than a separate always-on ML pipeline. That's
a deliberate scope decision appropriate for an FYP, not a missing feature —
worth saying explicitly if asked about it in the viva.

## What's deliberately simplified, and why (good viva answers)

- **Candidate photo storage** — local disk via `express.static` for
  dev/viva simplicity. Swap `middleware/upload.js` to write to S3/GCS
  instead for production; the validate → random filename → return URL flow
  stays identical.
- **Notification resend** — re-sends a short generic notice rather than
  reconstructing the original HTML, since only a stripped text preview is
  stored (by design — storing full HTML bodies long-term isn't necessary
  and is one more thing that could leak content if the DB were compromised).
- **Fraud detection thresholds** — fixed constants (10 failed logins / 5
  registrations per IP per 24h) rather than a tuned or learned model. Easy
  to defend as "appropriate for this scope," and easy to point at exactly
  where they live if asked to justify or change them.
