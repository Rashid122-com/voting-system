# Secure Online Voting System — Frontend (Modules 1, 2, 4, 5, 7 & 8 scaffolded)

React 19 + Vite + Tailwind v4. Built against the backend's actual REST API
(see `../backend/README.md`), not a mock.

## Setup

```bash
npm install
npm run dev      # http://localhost:5173, proxies /api and /uploads to localhost:4000
npm run build    # production build
```

The backend must be running on port 4000 (default) for anything beyond the
static pages to work — `vite.config.js` proxies `/api` and `/uploads` there
in dev.

## What's implemented

- **Design system** (`src/index.css`, `src/components/ui/*`) — the visual
  identity is "official ballot": a letterhead navy + warm paper background,
  a single brick-red "seal" color reserved for the one critical action per
  screen (cast vote, publish results), Source Serif 4 for headings, IBM
  Plex Sans for UI text, IBM Plex Mono for anything that's actually
  data (vote tokens, hashes, IDs). Fonts are bundled locally via
  `@fontsource` (latin + latin-ext subsets only) — no Google Fonts CDN
  dependency, so the demo doesn't depend on internet access at viva time.
- **Auth flow** (Modules 1 & 2) — Register → Verify (OTP) → Login, wired to
  the real backend endpoints, with backend Zod validation errors surfaced
  per-field on the form.
- **Session handling** — the access token lives in memory only (never
  localStorage/sessionStorage, matching the backend's security design). A
  silent `POST /auth/refresh` call on every page load uses the browser's
  httpOnly refresh cookie to restore the session without re-entering a
  password. `src/api/client.js` also retries any request that 401s, once,
  via the same refresh flow.
- **Route protection** — `ProtectedRoute` blocks unauthenticated access and
  can additionally restrict by role once role-specific pages exist.
- **Elections list & detail** (Module 4) — `/elections` shows everything a
  voter is eligible for plus anything published; the detail page's call to
  action changes by lifecycle stage (nomination open / cast your vote /
  closed-pending-tally / view results).
- **Ballot & vote casting** (Module 7) — `/elections/:id/ballot` requires
  an explicit choice for every position before the submit button enables
  (abstain only offered where the backend says it's allowed). On success,
  the confirmation screen shows the stamp graphic and an honest statement
  of what was and wasn't recorded — no candidate choice is ever echoed
  back, because the backend never sends one back either.
- **Results** (Module 8) — `/elections/:id/results` renders vote counts
  per position as simple bar rows, plus the tally hash in mono type so
  it's visually flagged as a verifiable artifact, not just a number.
- **Nomination application** (Module 5) — `/elections/:id/nominate` lets
  an eligible voter apply for any position they haven't already applied
  to, with an optional manifesto and photo. The photo uploads immediately
  on file select (a separate request, per the backend's design), and the
  resulting URL is what actually gets submitted with the application.
  Existing applications and their review status (including a rejection
  reason, if rejected) show above the form.

## The signature design element

`src/components/ui/Seal.jsx` is a circular stamp graphic, animated onto the
screen on the vote-confirmation page (`BallotPage.jsx`). It's deliberately
tied to the system's real anonymity design: it confirms a vote was
recorded, never what it contained — so the one "delightful" visual moment
in the whole app reinforces the actual security property the backend
guarantees, rather than being decoration.

## Next to build

The admin console — election + position management, nomination review,
tally/publish, audit log viewer, dashboard, security flags — one module at
a time, same as the backend.
