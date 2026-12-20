# Seats — Implementation Plan

**Project:** MOVIQ CONNECT Fullstack Engineer Assessment (Part 2)  
**Budget:** 180 minutes maximum for the take-home, including verification and README  
**Status:** Proposed execution plan — validate against the assessment and repository before implementing  
**Target:** A reliable, small end-to-end product, not a production-sized platform.

> **For Claude Code / Codex:** Read the original assessment and this plan first. If Superpowers is available, use its execution, TDD, code-review, and verification workflows. Do not restart brainstorming or expand the scope unless a genuine blocker requires a change. If a skill is unavailable, follow the same checkpoints manually. Inspect the repository before changing anything; adapt paths and commands to existing conventions. Never claim a test passed without running it.

## 1. Goal and acceptance criteria

Build **Seats**, an event signup app with limited capacity and a FIFO (first in, first out) waitlist.

| ID | Assessment requirement | Acceptance criteria |
|---|---|---|
| R1 | Create an event | Organizer can enter title, date/time and positive integer capacity; valid event is persisted; invalid input shows an error. |
| R2 | Event page | Shows title, event date/time, capacity, seats left, confirmed attendees and ordered waitlist. |
| R3 | Sign up | Name and email required. Available seat → confirmed; full event → waitlisted with a one-based queue position. |
| R4 | Cancel | Attendee can cancel their own signup; cancelling a confirmed signup promotes the earliest active waitlisted attendee automatically in the same transaction. |
| R5 | Run the app | After documented dependency setup, one command starts a working local application with seeded demo data. |
| R6 | Tests | Automated tests cover allocation, FIFO promotion, cancellation and relevant safety invariants. Explain the test selection. |
| R7 | Submission | Source repository, readable commits where possible, README, accurate time spent, actual AI usage notes and Part 1 answers. |

### Scope boundaries

**Required:** All R1–R7. Prioritize reliable signup/cancellation and clear state over visual complexity.

**Convenience features included:** Simple event index; duplicate-email prevention; cancellation code (ownership mechanism); initial demo event.

**Not in scope:** Organizer accounts and roles, payments, email sending, third-party auth, notification jobs, event editing or deleting, multi-event registration, live WebSocket updates, external database/cloud deployment, admin dashboard, design system. No optional assessment stretch feature until all requirements are verified.

## 2. Technical choices and assumptions

### Stack

| Layer | Choice | Rationale |
|---|---|---|
| Fullstack | Next.js App Router + TypeScript | One codebase and runtime; leverages existing Next.js experience. |
| UI | React + Tailwind CSS | Fast, accessible, responsive screens without a component framework. |
| Backend | Next.js route handlers | Explicit API contracts; separation between UI and domain logic. |
| Persistence | SQLite + better-sqlite3 | Single local file, no external database, explicit transactions and fast setup. |
| Validation | Zod | Shared input constraints; validate all writes server-side. |
| Testing | Vitest | Test the actual domain service against isolated SQLite databases. |
| Runtime | A supported Node.js LTS compatible with chosen packages | Pin the tested major in .nvmrc and document it. |
| Tooling | npm, Git, ESLint, TypeScript | Familiar tools and reproducible installs with a committed lockfile. |

Use compatible stable dependency versions; inspect existing package.json and lockfile first. Avoid unnecessary state managers, ORMs, separate backend servers, full auth providers, Docker, or deployment setup for the MVP. SQLite is intended for a single local application instance, not ephemeral serverless or multi-instance deployment.

### Proposed assumptions (document in README)

- The brief does not require authentication. Anyone can create and browse events; the demo is not an organizer authorization system.
- A person is identified by a trimmed, case-insensitive email **within an event**. Only one active signup per email per event is allowed; cancellation permits rejoining at the end of the queue if waitlisted.
- The event page publicly lists attendee names and queue positions, as requested. Never expose attendee email addresses, cancellation codes, token hashes or other private fields in public responses.
- Attendees receive a cryptographically random cancellation code on signup. Possession allows cancellation of that signup only. No account, email verification or code recovery is included. Clearly tell users to retain their code; use synthetic names/emails in demo data.
- Waitlist order is registration order, not alphabetic order or browser timestamp. Positions are computed from currently active waitlisted rows; cancelled rows do not count.
- A confirmed cancellation promotes only the first eligible waitlisted attendee. Cancelling a waitlisted person simply removes them and updates positions. Repeated cancellation is harmless.
- Event date/time input uses the creator's browser-local time, stored as UTC and displayed in the viewer's local timezone with timezone indication. Validate date/time. For a minimal consistent policy, the app shows past events but disables new signup and rejects them server-side; cancellation remains allowed. If time becomes tight, omit this extra policy consistently and document the simpler behavior.
- This is a demo; initial data uses fictional people. No email notifications or background jobs are needed for automatic promotion.
- Visitors see updated state after a new page load, manual refresh or their own successful action. Real-time updates are not promised.

## 3. Architecture

```text
Browser UI
  └─ HTTP /api/events/*
       └─ Route handlers: parse, validate, map safe errors
            └─ Event / registration services: business rules
                 └─ SQLite: queries + transactions + constraints
```

Keep the business rules independent from React/Next request objects so that real transaction behavior is easy to test. Use Node runtime for all handlers that touch SQLite. Keep database modules and secrets out of the browser bundle. Do not create redundant layers just to match the example filenames.

### Suggested repository layout

```text
src/
  app/
    page.tsx                         # Events list + create-event link
    events/new/page.tsx              # Create form
    events/[eventId]/page.tsx        # Event details + signup + cancel
    api/events/route.ts              # GET, POST
    api/events/[eventId]/route.ts    # GET
    api/events/[eventId]/signups/route.ts
    api/events/[eventId]/cancel/route.ts
  components/
    EventForm.tsx
    EventDetails.tsx
    SignupForm.tsx
    CancelForm.tsx
  lib/
    validation.ts
    db.ts
    schema.ts
    errors.ts
    types.ts
    events.service.ts
    signups.service.ts
tests/
  signups.test.ts
  events.test.ts
scripts/
  seed.ts
docs/
  IMPLEMENTATION_PLAN.md
  AI_USAGE.md                        # Working log; summarize in README
README.md
.nvmrc
.gitignore
package.json
package-lock.json
```

If existing project layout differs, keep its conventions. The names above are hints, not required extra abstractions.

## 4. Data model and invariants

### Events

| Column | Type / rule |
|---|---|
| id | INTEGER PRIMARY KEY |
| title | TEXT NOT NULL |
| starts_at | TEXT NOT NULL (normalized ISO UTC timestamp) |
| capacity | INTEGER NOT NULL, CHECK capacity > 0 |
| created_at | TEXT NOT NULL (UTC) |

### Signups

| Column | Type / rule |
|---|---|
| id | INTEGER PRIMARY KEY AUTOINCREMENT — registration sequence used for FIFO |
| event_id | INTEGER NOT NULL, REFERENCES events(id) |
| name | TEXT NOT NULL |
| email | TEXT NOT NULL — normalized before storage |
| status | TEXT NOT NULL, CHECK status IN ('confirmed', 'waitlisted', 'cancelled') |
| cancellation_token_hash | TEXT NOT NULL UNIQUE |
| created_at | TEXT NOT NULL (UTC) |
| cancelled_at | TEXT NULL (UTC) |

Database requirements:
- Enable foreign keys on each connection.
- Unique partial index on (event_id, email) WHERE status IN ('confirmed','waitlisted').
- Index on (event_id, status, id) for counting and FIFO selection.
- Use parameterized SQL statements, never interpolate user inputs.
- Initialize schema idempotently. Use a configurable database file path; put runtime DB files outside source control.
- Consider WAL and a short busy timeout for the local file. Handle lock failures safely; never report success if a transaction rolls back.

**Core invariants:**
1. Confirmed count ≤ event capacity.
2. One active signup per normalized email per event.
3. Cancelled signups never occupy a seat or appear on the active waitlist.
4. When an available seat is created by cancellation and a waitlist exists, the oldest active waiting signup is promoted atomically.
5. Seats left = capacity − confirmed count; waitlist position = 1 + count of earlier active waitlisted signups in the same event.
6. Cancel authorization is scoped to the targeted event and signup code. Valid repeated cancellation must not promote twice.

Do not persist derived seat counts or queue positions; derive them from rows. Read an event's public snapshot consistently (one read transaction or equivalent consistent query).

## 5. Business logic

### 5.1 Signup

Perform the complete read/check/write sequence in a **single immediate SQLite write transaction** (e.g. the driver's immediate transaction variant). Keep it synchronous; do not await network or unrelated operations while holding the transaction.

```text
BEGIN IMMEDIATE
  Find event; fail if missing or signup closed under the chosen policy
  Normalize validated email
  Reject an existing active signup in this event (database index is final guard)
  Count confirmed signups for this event
  status = confirmed if confirmed_count < capacity, else waitlisted
  Generate a random cancellation token; persist only its SHA-256 hash
  Insert signup
  If waitlisted: compute one-based active waitlist position using signup id
  Read sanitized result as needed
COMMIT
Return status, position (if waitlisted), and raw token for the newly created signup only
```

Return the raw token only after a successful commit. Never use a separate read outside the transaction to decide whether to allocate a seat.

### 5.2 Cancellation and promotion

```text
BEGIN IMMEDIATE
  Hash the submitted cancellation code
  Find signup matching event_id + token hash
  If not found: return a generic not-found error
  If already cancelled: return alreadyCancelled = true, no mutation
  Record previous status
  Mark signup cancelled and set cancelled_at
  If previous status was confirmed:
    Find first active waitlisted signup ORDER BY id ASC LIMIT 1
    If found: mark it confirmed
  Read sanitized result as needed
COMMIT
Return cancellation outcome (not promoted person's private data)
```

Never split cancellation and promotion into two commits. Do not implement a background worker. A failed promotion must roll back the cancellation too.

### Example: Capacity = 2

| Action | Confirmed | Waitlist | Seats left |
|---|---|---|---:|
| Alice signs up | Alice | — | 1 |
| Ben signs up | Alice, Ben | — | 0 |
| Cara signs up | Alice, Ben | Cara (1) | 0 |
| Dan signs up | Alice, Ben | Cara (1), Dan (2) | 0 |
| Alice cancels | Ben, Cara | Dan (1) | 0 |
| Dan cancels | Ben, Cara | — | 0 |
| Ben cancels | Cara | — | 1 |

## 6. API and UI contracts

Use a consistent JSON error format such as { error: { code, message } }. Return explicit safe errors, not SQL diagnostics or stack traces. Use positive integer IDs and reject malformed inputs. Limit title/name length and email length (suggested: title ≤ 120 characters, name ≤ 80, email ≤ 254); capacity is an integer within a documented reasonable demo range, e.g. 1–10,000.

| Method and route | Input | Successful result |
|---|---|---|
| GET /api/events | — | 200: list of public event summaries, including available seats |
| POST /api/events | title, startsAt, capacity | 201: created event with ID |
| GET /api/events/:eventId | — | 200: event detail, confirmed [{id,name}], waitlist [{id,name,position}], confirmedCount, seatsLeft |
| POST /api/events/:eventId/signups | name, email | 201: status, position (nullable), cancellationCode |
| POST /api/events/:eventId/cancel | cancellationCode | 200: cancelled, alreadyCancelled, promoted (boolean) |

Error mapping:
- 400: malformed JSON, invalid input/ID.
- 404: missing event or invalid cancellation code for that event.
- 409: duplicate active signup or event closed (if past-event policy is enabled).
- 500: unexpected failure; generic client message; log diagnostics without personal data or codes.
- Optional 503 for a database-busy condition if implemented and tested; otherwise fail safely.

All GET data must be current, not stale static build output. Explicitly choose dynamic/no-store behavior for event data where needed. Never render a cancellation code in the public list or a URL, log it, or persist raw cancellation codes in the database.

### Page 1 — Event index (/)
- Event cards containing title, date/time, seats left, and a link to details.
- Create-event action; meaningful empty and error states.
- Responsive single-column mobile layout, wider grid/stack on desktop.

### Page 2 — Create event (/events/new)
- Labeled title, datetime-local, capacity inputs. Browser converts valid local datetime to ISO UTC before request.
- Inline validation, submit pending state, error feedback, redirect to created event.
- No account flow.

### Page 3 — Event detail (/events/:id)
- Event heading, date/time with timezone, clear capacity/availability indicator.
- Signup form with name and email. Button state prevents accidental repeat submission.
- On successful signup, show Confirmed or Waitlisted + position, and display a cancellation code with a copy affordance and clear instruction to retain it.
- Separate confirmed attendees and ordered waitlist sections; show empty states.
- Cancel form accepts the saved code; show a short confirmation and refresh event state on success.
- Refresh control or reload for changes made by other visitors. Do not imply live updates.
- Forms accessible by keyboard, visible focus, readable error/success states, labeled fields, responsive layout.

Keep UI polished but simple. Avoid decorative features not necessary for assessment. Use TypeScript response types and plain hooks/fetch; a state management package is unnecessary.

## 7. Execution plan — 180 minutes maximum

Maintain task checkboxes in this plan or the working log. Every behavior task should use Red → Green → Refactor when practical: add a meaningful failing test, implement the smallest solution, run it again, and clean up. For setup and visual tasks, use explicit manual/build checks instead of artificial unit tests.

### Phase 0 — Bootstrap and validate scope (0–20 min)

- [ ] Read original assessment; confirm required deliverables and write down proposed assumptions.
- [ ] Inspect repository: existing files, Git status, package scripts, Node and package manager versions.
- [ ] If empty, scaffold Next.js + TypeScript + Tailwind + App Router + ESLint. Do not replace an existing working project.
- [ ] Install minimal compatible dependencies: better-sqlite3, its types if needed, Zod, Vitest, and a small TS script runner if needed for seeding.
- [ ] Set up test script, typecheck, lint and build scripts. Configure test imports.
- [ ] Set .gitignore for DB files, WAL/SHM sidecars, .env secrets, build and dependency output.
- [ ] Verify baseline dev server and test runner. Record real start time.
- [ ] Commit: `chore: initialize seats app and tooling`

**Gate:** Local app opens; test runner starts; no dependency incompatibility. If SQLite native installation is blocked, timebox investigation to 10 minutes within the 20-minute phase, use a compatible Node/toolchain or another supported SQLite driver with equivalent transaction guarantees, and document the change.

### Phase 1 — Schema, event service and signup domain (20–65 min)

**Task 1.1: Persistence**
- [ ] Write isolated database setup and initialization tests where useful; implement schema and indexes.
- [ ] Support passing a temporary database/connection to services. Avoid test data in the real DB.

**Task 1.2: Event service**
- [ ] Test creation and missing/invalid data where relevant, then implement create/get/list and safe event snapshot.

**Task 1.3: Signup**
- [ ] Add failing tests for confirmed allocation, full-event waitlist, FIFO positions and duplicate normalized email.
- [ ] Implement immediate-transaction signup and token creation. Run tests.

**Task 1.4: Cancel / promotion**
- [ ] Add failing tests for confirmed cancellation with FIFO promotion, cancellation without a waitlist, cancellation of waiting signup, invalid code and repeated cancellation.
- [ ] Implement atomic cancellation/promotion. Add rollback test if feasible.

**Task 1.5: Seed**
- [ ] Seed at least one future demo event with a small capacity so reviewers can quickly fill it and exercise the waitlist.
- [ ] Provide repeatable, non-destructive seeding. On a fresh DB, initialize/seed automatically via the documented dev startup path or create a single bootstrap command. Do not reseed user records on every restart.
- [ ] Run targeted tests and commit: `feat: implement transactional event registration and waitlist`

**Gate:** Real SQLite tests show signup/cancel invariants. Never proceed with a known overbooking or promotion bug just to finish UI.

### Phase 2 — API (65–90 min)

- [ ] Implement shared request schemas and safe error mapping.
- [ ] Implement GET/POST events, GET detail, POST signup, POST cancel.
- [ ] Connect handlers to services; use correct Node runtime and fresh reads.
- [ ] Confirm response serialization does not leak email/token/hash fields.
- [ ] Smoke test with HTTP requests: create capacity-1 event → signup twice → cancel first → inspect result. Test duplicate and malformed inputs.
- [ ] Add small API tests if practical; otherwise retain repeatable smoke steps in README.
- [ ] Commit: `feat: expose validated event and registration endpoints`

**Gate:** The entire workflow works through HTTP before UI wiring.

### Phase 3 — Frontend (90–140 min)

- [ ] Build simple event list, responsive layout and create form.
- [ ] Build event details with seats-left indicator and clear confirmed/waitlist sections.
- [ ] Connect signup with validation, pending and result state, queue position, and private cancellation code.
- [ ] Connect cancellation form and refresh state after mutations.
- [ ] Handle page not found, failed requests, empty states, duplicate signup and closed signup (if enabled).
- [ ] Use desktop and narrow mobile viewport manual check; verify keyboard access.
- [ ] Commit: `feat: deliver responsive event signup and cancellation UI`

**Gate:** A reviewer can perform R1–R4 entirely in the browser without curl or editing data.

### Phase 4 — Targeted testing and code review (140–160 min)

- [ ] Run all tests, typecheck, lint, build; fix meaningful failures.
- [ ] Run the critical manual E2E scenario below using fresh seed/demo data.
- [ ] Review security and concurrency checklist in Section 9.
- [ ] If time permits, exercise competing signups using two HTTP requests/connections against a capacity-1 event. Verify exactly one confirmed signup. Do not report a standalone concurrency test as automated unless implemented and run.
- [ ] Review git diff for unnecessary changes, generated secrets/data, debugging logs and private emails.
- [ ] Commit actual fixes/tests: `test: cover waitlist edge cases and harden registration`

**Gate:** Important tests pass and clean app build succeeds; disclose any unresolved problem.

### Phase 5 — README and delivery (160–180 min)

- [ ] Write README according to Section 10, including rationale for chosen tests.
- [ ] Record real AI correction examples and human verification; never manufacture them.
- [ ] Insert user-authored/approved Part 1 responses or link a separate PART_1.md. Reserve personal-experience writing for the user; do not invent examples from their career.
- [ ] Verify setup from a clean directory or clean DB if feasible: npm ci, then the documented one-command startup (e.g. npm run dev).
- [ ] Record actual elapsed take-home time and verification results.
- [ ] Final commit: `docs: document setup, trade-offs and assessment notes`
- [ ] Ensure no runtime DB, tokens, personal data, dependencies or generated build outputs are tracked. Share repo/zip only after user approval.

**Time-control rule:** At 140 minutes, stop adding features. At 160 minutes, prioritize startup reproducibility, required README and accurate disclosure. If behind schedule, cut visual polish, optional policies, extra feature ideas and nonessential tests before touching the required business behavior. Do not silently exceed the three-hour limit or claim planned time is actual time.

## 8. Test strategy

Use isolated temporary or in-memory SQLite databases. Inject a database instance into domain services. Set up schema per test or reset safely between tests. Test behavior and constraints rather than mocking the database or merely checking internal method calls.

### Priority test cases

| Priority | Scenario | Expected result |
|---|---|---|
| P0 | Capacity 2; signup 3 distinct people | 2 confirmed; third waitlisted at position 1; seats left 0 |
| P0 | Capacity 1; signup A, B, C; cancel A | B confirmed; C remains waiting at position 1 |
| P0 | Cancel a waitlisted signup | No confirmed cancellation/promotion; subsequent positions shift correctly |
| P0 | Cancel a confirmed signup without waitlist | Seats left increases by 1 |
| P0 | Invalid code or code used on another event | No state changes; not found |
| P0 | Repeat valid cancellation | Idempotent result; no second promotion |
| P0 | Same email with casing/whitespace variants | One active signup; second attempt rejected |
| P1 | Cancel a signup and rejoin | New active signup, new code; new FIFO order if event is full |
| P1 | Invalid event input; missing event | Clear rejection; no invalid DB row |
| P1 | Signup across two distinct events | Counts, duplicates and waitlists isolated per event |
| P1 | Public event snapshot | No email, raw cancellation code or token hash exposed |
| P1 | Two overlapping requests for last seat | At most one confirmed; other waitlisted |
| P2 | Force transaction failure during promotion | Cancellation rolls back; state remains consistent |

Implement P0 cases first. P1 and P2 are ordered enhancements within available time. An HTTP overlap check is useful but not a proof of database concurrency under all deployment models. Verify the transaction boundaries in actual code and document remaining gaps.

**Why these tests:** Core risk is corrupted allocation and queue state, not presentational components. Tests exercise the true persistence behavior, ownership, duplicate prevention and idempotency; a manual browser smoke test covers UI integration.

### Required browser smoke test

1. Create fixture event with capacity 1 and a future date.
2. Sign up Alice and retain her cancellation code; verify confirmed and zero seats.
3. Sign up Ben and Cara; verify positions 1 and 2.
4. Submit Alice's cancellation code; verify Ben becomes confirmed and Cara becomes position 1.
5. Submit Cara's code; verify Ben remains confirmed and waitlist is empty.
6. Submit Alice's code again; verify no new promotion or seat change.
7. Try duplicate Ben signup and invalid cancellation code; check clear error and unchanged state.
8. Reload page; verify data persists. Confirm displayed event data never includes emails.
9. Restart dev server if time permits; check persistence again.

## 9. Quality and security review checklist

- [ ] Every write validates request JSON on server; ID and capacity constraints are enforced.
- [ ] No SQL injection through user inputs: statements parameterized.
- [ ] Signup read/check/write uses one immediate transaction and constraint-backed email uniqueness.
- [ ] Cancellation and promotion uses one immediate transaction; FIFO deterministic by registration ID.
- [ ] All routes touching database run server-side with compatible Node runtime.
- [ ] Random secret generation uses cryptographic randomness (e.g. 32 bytes); only hash persists.
- [ ] No unauthorized cancellation via bare signup ID/name/email; code scoped to event.
- [ ] Event APIs do not serialize complete DB rows or expose emails/secrets.
- [ ] React text output handles user-entered names/titles without raw HTML insertion.
- [ ] Failed request or DB lock does not produce false success; repeated cancellation safe.
- [ ] UI shows loading/error/success states and refreshes authoritative state after mutation.
- [ ] No runtime SQLite file, lock file sidecar, secret or personal data committed.
- [ ] Verify no stale cached seat count after mutation/reload.
- [ ] Tests, lint, typecheck and production build actually run; capture real failures and fixes.
- [ ] Document demo limitations: public event creation/names, no rate limiting or email verification, no code recovery, no multi-instance deployment, and limited real-time experience.

## 10. README / submission structure

1. **Seats** — short overview and feature list, optionally one screenshot.
2. **Run locally** — tested Node version, dependency setup, one startup command, app URL, test/lint/typecheck/build commands, seed behavior.
3. **Architecture** — simple UI → API → domain → SQLite flow; transaction boundary.
4. **Assumptions** — all relevant assumptions, adjusted to match actual implementation.
5. **Key decisions and trade-offs** — why fullstack Next.js; why SQLite; why FIFO by registration ID; why random cancellation codes; why no full auth/notifications.
6. **Testing** — actual test cases/results, rationale, and known gaps.
7. **AI usage** — 2–3 real examples where AI output was rejected, corrected or substantially changed, plus what the human independently verified.
8. **Not done / next steps** — honest limitations, production hardening and improvements. No claim that optional features exist if not built.
9. **Time spent** — actual elapsed time (not the 180-minute budget); explain any material trade-offs.
10. **Part 1 written questions** — user-owned answers (3–6 sentences each) and real portfolio/GitHub links, or link to PART_1.md.

Suggested local commands; adjust to actual package scripts and verify before publishing:

```bash
npm ci
npm run dev     # initializes fresh demo DB and starts app on localhost:3000
npm test        # runs unit/integration tests once
npm run lint
npm run typecheck
npm run build
```

### AI usage working log (start at Phase 0)

Keep contemporaneous notes in docs/AI_USAGE.md. For each *actual* interaction worth documenting:

```text
Task / timestamp:
AI's actual suggestion:
Why I rejected or changed it:
What I implemented instead:
How I personally verified the change:
```

Potential areas to watch (NOT claimed actual incidents): non-atomic seat allocation, wrong FIFO ordering, exposing emails, missing input validation, weak cancellation authorization. Use these as review questions only; log genuine differences observed while coding.

### Part 1 — separate user-authored deliverable

The assessment asks four real-experience questions:
1. Unclear requirements and how you resolved them.
2. AI-generated code that was wrong/risky and how you caught it.
3. Fastest real shipment and what you deliberately deferred.
4. Maintaining code quality with AI-assisted speed.

Write authentic, concise (3–6 sentence) responses and include actual GitHub/portfolio links or truthful descriptions of private work. Do not fabricate incidents, metrics, links or personal verification.

## 11. Definition of done

- [ ] R1–R4 work end-to-end from browser.
- [ ] Confirmed capacity, FIFO promotion and duplicate/ownership invariants are verified.
- [ ] Public API does not disclose private fields.
- [ ] Project starts using README instructions, from a fresh DB with seed data.
- [ ] Critical automated tests pass; lint, typecheck and production build run and results truthfully recorded.
- [ ] Git history and README are clear.
- [ ] Genuine AI usage notes and Part 1 user-authored answers are included before final submission.
- [ ] No known critical defects; disclose any remaining issues or skipped requirements.

## 12. Ready-to-use execution prompt

Copy the assessment and this file into the project (e.g. docs/ASSESSMENT.pdf and docs/IMPLEMENTATION_PLAN.md), then use this prompt with Claude Code or Codex:

```text
You are implementing Seats for the MOVIQ CONNECT Fullstack Engineer assessment.

Read docs/ASSESSMENT.pdf (if available) and docs/IMPLEMENTATION_PLAN.md in full.
Treat the original assessment as authoritative. The plan is an implementation guide.
Inspect the current repository and available Superpowers skills.

Use Superpowers' executing-plans workflow (if installed) and TDD for core business
logic. Use code review and verification-before-completion when available. Do not
restart the design process or introduce unnecessary architecture. Follow the plan
sequentially, mark completed tasks, make small readable commits, and report blockers
or conflicts before major scope changes.

Hard constraints:
- 180 minutes maximum for the take-home, including verification and README.
- No overbooking; atomic signup/cancellation/promotion and FIFO queue.
- No public emails or cancellation secrets.
- Validate input server-side, test core logic against real isolated SQLite databases.
- Keep the MVP runnable with one documented startup command and seed data.
- Log actual AI suggestions/corrections as they occur. Do not fabricate human
  verification, elapsed time, personal project experiences, or test results.
- Do not add stretch features or deploy externally unless required work is complete
  and the user approves.

First summarize the plan, repository state, any genuine blockers, and the first
task. Then proceed through the implementation, review and verification gates.
At the end report completed requirements, commands actually run and results,
remaining limitations, actual elapsed time, and any user action required for submission.
```

---

**Source:** [Moviq] Fullstack-Engineer-Assessment.pdf, pp. 1–2.  
**Plan-authored decisions:** stack, local deployment, cancellation code, email uniqueness, timezone/past-event behavior, data model, UI, API and time allocation are proposed technical/product decisions, not specified by Moviq. Revisit only if repository constraints or user feedback justify changing them.
