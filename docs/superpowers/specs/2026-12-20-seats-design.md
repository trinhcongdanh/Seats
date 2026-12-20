# Seats — Design

**Date:** 2026-12-20
**Source of truth:** `docs/ASSESSMENT.pdf` (MOVIQ CONNECT Fullstack Engineer assessment, Part 2).
**Starting point:** `docs/IMPLEMENTATION_PLAN.md`. This document supersedes it where they differ; anything not mentioned here (column list, invariants, README structure, AI-usage log format) follows the plan as written.

## 1. Intent

A hiring take-home. Reviewers judge a small, working, well-judged app plus a README explaining assumptions, trade-offs, tests and AI usage. The candidate wants the code to visibly demonstrate **API design, HTTP semantics, validation, error handling and separation of concerns**, not just a working UI.

Hard limit: **3 hours total**, including verification and README.

## 2. Goals / non-goals / anti-goals

**Goals**
- Create event (title, date/time, capacity) → event page (details, seats left, confirmed list, ordered waitlist) → sign up (name + email; confirmed or waitlisted with position) → cancel (FIFO promotion of the first waitlisted, atomically).
- `npm run dev` is the only command after `npm ci`; demo data appears automatically.
- A reviewer can exercise the full waitlist/promotion flow in one browser with clicks only.

**Non-goals:** auth/accounts, email sending, event edit/delete, live updates, deployment, Docker, past-event policy, concurrency/race test, optional stretch feature (only if everything else is verified and time remains — user approves first).

**Anti-goals (failure even if it "works")**
- Overbooking, or promotion split from cancellation across two commits.
- Emails, raw cancel codes or token hashes in any public response, page, URL or log.
- Business rules living in route handlers or React components.
- Claiming tests/time/AI incidents that didn't actually happen.

## 3. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **Next.js Route Handlers (REST) + service layer + SQLite** | One extra layer vs Server Actions (~25 min), but shows HTTP contract, status codes, validation, error mapping; handlers are directly testable. | **Chosen** by user. |
| Next.js Server Actions + service layer | Fastest; no API phase. Hides HTTP semantics the candidate wants to show. | Rejected. |
| Separate API server (Express) + SPA | Two processes, harder one-command start, no benefit at this size. | Rejected. |

Cancellation UX:

| Option | Decision |
|---|---|
| A. Code shown once; paste to cancel | Rejected — clunky demo. |
| **B. Code shown once and remembered in localStorage; Cancel button on your own rows; paste form as fallback** | **Chosen** by user. |
| C. Cancel by email | Rejected — anyone can cancel anyone. |

## 4. Stack (decided)

Next.js App Router + TypeScript + Tailwind; Route Handlers on the Node runtime; SQLite via `better-sqlite3`; Zod for request validation; Vitest. npm with committed lockfile; `.nvmrc` pinned to the Node major used (currently 24). Use current stable versions; check Next.js docs for the current Route Handler signature (e.g. `params` as a Promise).

## 5. Architecture

```
Pages (server components, dynamic, fresh reads) ──┐
Client components (SignupForm, CancelControls) ── fetch ──> /api/* Route Handlers
                                                             parse JSON → Zod → service → map error → JSON
                                                          └─> services (events, signups): all rules + transactions
                                                               └─> db.ts: connection, schema init, seed
```

- **Services** take a `Database` handle as an argument (no hidden global), so tests use a temp DB. Services throw a typed `AppError(code, httpStatus-agnostic kind)`; handlers map kinds to status.
- **Server pages** read through the service directly (no HTTP round-trip to self). Mark data pages dynamic / no-store.
- **Client components** call the REST API, then `router.refresh()` to re-render authoritative state.
- `db.ts` exports a lazily-created singleton for the app; path from `SEATS_DB_PATH`, default `data/seats.db` (gitignored, incl. `-wal`/`-shm`). Foreign keys on, WAL on, short busy timeout.

## 6. Data model and invariants

As in the plan §4 (events; signups with `status IN ('confirmed','waitlisted','cancelled')`, `cancellation_token_hash UNIQUE`, partial unique index on `(event_id, email)` for active rows, index on `(event_id, status, id)`). Derived values (seats left, positions) are never stored. FIFO = signup `id` order.

## 7. Business logic

- **Signup:** one `BEGIN IMMEDIATE` transaction (`db.transaction(...).immediate()`): event exists → normalized (trimmed, lowercased) email not already active → count confirmed → insert as confirmed or waitlisted → compute position if waitlisted. Token = 32 random bytes (base64url); store SHA-256 hash only. Return raw code only after commit.
- **Cancel:** one `BEGIN IMMEDIATE` transaction: find by `event_id` + token hash → not found ⇒ 404 → already cancelled ⇒ `{alreadyCancelled: true}`, no mutation → mark cancelled → if it was confirmed, promote the lowest-id waitlisted row.
- Duplicate email: service check gives a clean 409; the unique index is the final guard (map its constraint error to the same 409).
- Rejoin after cancel is allowed and goes to the back of the queue.

## 8. API contract

Error body everywhere: `{ "error": { "code": string, "message": string } }`. Never return SQL text or stack traces; log server errors without emails/codes.

| Route | Body | Success |
|---|---|---|
| `GET /api/events` | — | 200 `[{ id, title, startsAt, capacity, seatsLeft }]` |
| `POST /api/events` | `{ title, startsAt (ISO), capacity }` | 201 event |
| `GET /api/events/:id` | — | 200 `{ id, title, startsAt, capacity, confirmedCount, seatsLeft, confirmed: [{id,name}], waitlist: [{id,name,position}] }` |
| `POST /api/events/:id/signups` | `{ name, email }` | 201 `{ signupId, status, position \| null, cancellationCode }` |
| `POST /api/events/:id/cancel` | `{ cancellationCode }` | 200 `{ cancelled: true, alreadyCancelled, promoted }` |

Status mapping: 400 malformed JSON / invalid input / non-positive-integer id; 404 missing event or code not valid for that event; 409 duplicate active email; 500 unexpected (generic message).
Limits: title ≤ 120, name ≤ 80, email ≤ 254 and valid format, capacity integer 1–10,000, `startsAt` valid ISO datetime.

## 9. UI

- `/` — list of events (title, local date/time, seats left, link) + "New event" link; empty state.
- `/events/new` — labeled title, `datetime-local`, capacity; browser converts to ISO UTC; inline errors from API; pending state; redirect to event on 201.
- `/events/[id]` — heading, date/time with timezone, "N of M seats left"; signup form; confirmed list; waitlist with positions; 404 page for unknown id.
  - **After signup:** show Confirmed / Waitlisted #N and the cancellation code with copy button and "keep this to cancel from another device".
  - **Cancel (option B):** localStorage key `seats:codes:<eventId>` → `{ [signupId]: code }`. Rows whose id has a saved code show a **Cancel** button. A small "Have a cancellation code?" form cancels by pasted code. On success or `alreadyCancelled`, delete the stored code and refresh.
- Keyboard accessible, labeled fields, visible focus, readable errors; single column on mobile. No design system, no decorative extras.

## 10. Seed (builder's call, marked)

On first DB open, after schema init, if `events` is empty insert:
1. **"Demo: open event"** — capacity 2, no signups (reviewer fills it and triggers the waitlist).
2. **"Demo: full event"** — capacity 2, three fictional signups (2 confirmed, 1 waitlisted) so the populated UI is visible immediately. Their codes are discarded (cannot be cancelled from the UI — note in README).

Events can't be deleted, so the "empty" check only fires on a fresh DB.

## 11. Tests (Vitest, real SQLite temp file per test)

**Service tests (P0):**
1. Capacity 2, three signups → 2 confirmed, third waitlisted #1, seats left 0.
2. Capacity 1, A/B/C, cancel A → B confirmed, C waitlisted #1.
3. Cancel a waitlisted signup → no promotion; later positions shift.
4. Cancel confirmed with empty waitlist → seats left +1.
5. Invalid code, and a valid code used on another event → 404, no state change.
6. Repeat cancel → `alreadyCancelled`, no second promotion.
7. Email casing/whitespace variants → second rejected (409).
8. Public snapshot contains no `email`, code or hash fields.

**Route-handler tests** (import the exported `POST` and call it with a `Request`, DB pointed at a temp file):
9. Invalid body (e.g. capacity 0 / missing email) → 400 with error shape.
10. Duplicate signup → 409.
11. Wrong cancellation code → 404.

**Why these:** the risk is corrupted seat/queue state and leaking private data, not rendering. No race test: `better-sqlite3` is synchronous in one process, so overlapping HTTP requests are already serialized and the test could not fail; correctness relies on `BEGIN IMMEDIATE` + the unique index, which the README explains.

Manual browser smoke test as in plan §8, using option-B buttons instead of pasting codes, plus one paste-code cancel.

## 12. Time budget (180 min)

| Min | Work | Commit |
|---|---|---|
| 0–20 | Scaffold, deps, scripts (dev/test/lint/typecheck/build), .gitignore, .nvmrc | `chore: …` |
| 20–70 | db.ts + schema + seed, services, tests 1–8 | `feat: transactional registration and waitlist` |
| 70–95 | Zod schemas, error mapping, 5 handlers, tests 9–11 | `feat: REST endpoints` |
| 95–140 | Pages + SignupForm + CancelControls | `feat: UI` |
| 140–160 | All checks, smoke test, security checklist (plan §9), diff review | `test/fix: …` |
| 160–180 | README, AI notes, actual time | `docs: …` |

At 140 min stop features; cut UI polish first, never business behavior. Keep `docs/AI_USAGE.md` as a live log from minute 0.

## 12a. Working process (my calls, marked)

- **AI-usage log:** the builder appends short factual entries to `docs/AI_USAGE.md` only when the candidate actually rejects/changes a suggestion or verifies something by hand (what was proposed, what changed, how it was checked). Never invents entries or writes in the candidate's voice; the candidate curates the README section.
- **Checkpoints:** the builder stops briefly at each phase gate/commit in §12 to show what passed and the elapsed time; the candidate decides whether to continue, and owns the 140-min cutoff call.
- **Past dates:** `startsAt` in the past is accepted (no past-event policy); documented as an assumption.

- **Repo contents (candidate's decision):** commit `docs/IMPLEMENTATION_PLAN.md` and this design doc; README links to them. `docs/ASSESSMENT.pdf` and `.DS_Store` are gitignored and never committed.

## 13. Left to the builder

File names inside `src/lib`, error-code strings, Tailwind styling, how the test helper creates temp DBs, exact Zod email rule, `next.config` tweaks needed for `better-sqlite3` (e.g. `serverExternalPackages`).

## 14. Owned by the candidate (not the builder)

Part 1 answers and links, real AI-usage incidents, actual elapsed time.
