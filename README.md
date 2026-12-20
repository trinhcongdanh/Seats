# MOVIQ — Fullstack Engineer Assessment

This repository contains both parts of the assessment:

- [Part 1 — Written Answers](#part-1--written-answers)
- [Part 2 — Seats](#part-2--seats)

## Part 1 — Written Answers

My answers to the four Part 1 questions are in [`WRITTEN_ANSWERS.md`](WRITTEN_ANSWERS.md).

Links:
- GitHub: https://github.com/trinhcongdanh
- LinkedIn: https://www.linkedin.com/in/trinhcongdanh/

## Part 2 — Seats

A small event signup app with limited capacity and a fair, first-come-first-served waitlist.

- **Create an event**: title, date and time, capacity.
- **Event page**: details, seats left, confirmed attendees, and the ordered waitlist.
- **Sign up** with name and email. If there's room you're confirmed; otherwise you join the waitlist and see your position.
- **Cancel** your spot. If you held a seat, the first person on the waitlist is promoted automatically, in the same database transaction.
- **Live updates**: the event page refreshes itself every 10 seconds, and tells you when your waitlisted signup is promoted.

![Events list](docs/screenshots/events.png)
![Event page with a full event and its waitlist](docs/screenshots/event-detail.png)

*Screenshots use the built-in demo data. No emails or cancellation codes are shown.*

Built for the MOVIQ CONNECT Fullstack Engineer assessment (Part 2).

### Run locally

Requires **Node.js 24** (see `.nvmrc`), which is the version this project is tested on. No external services. The database is a local SQLite file.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. On first start the app creates `data/seats.db` and seeds two demo events:

- **Hands-on Pottery Workshop**: capacity 2, empty. Fill it to see the waitlist.
- **Founders Breakfast: Fundraising Q&A**: capacity 2, already full with three fictional people (two confirmed, one waitlisted).

Seeding only runs when the database has no events, so restarting never duplicates or overwrites data. To start over, stop the server and delete `data/`. To use a different file, set `SEATS_DB_PATH=/path/to/file.db`.

Other commands:

```bash
npm test            # Vitest: services, route handlers, validation and saved-code logic
npm run lint
npm run typecheck
npm run build && npm start   # production build
```

### Architecture

```
Browser
 ├─ Server pages (/, /events/[id])  ── read via services ──┐
 └─ Client forms (create, signup, cancel) ── fetch ──> /api/* Route Handlers
                                                         parse JSON → Zod → service → map error → JSON
                                                       └─> src/lib/*.service.ts   all business rules + transactions
                                                            └─> src/lib/db.ts     better-sqlite3, schema, seed
```

- **Route handlers are thin.** Each one parses the id and JSON body, validates it with Zod, calls a service, and turns a typed `AppError` into one error shape: `{ "error": { "code", "message" } }`.
- **Services hold all the rules** and take a database handle as an argument, so tests run them against a real temporary SQLite file.
- **Pages read through the services directly**, with no HTTP call to the app's own API. After every signup or cancel, the client calls `router.refresh()` so counts and lists always come from the server.

| Method and route | Body | Success | Errors |
|---|---|---|---|
| `GET /api/events` | | 200 list of `{id, title, startsAt, capacity, seatsLeft}` | |
| `POST /api/events` | `{title, startsAt, capacity}` | 201 event | 400 |
| `GET /api/events/:id` | | 200 event, confirmed `[{id,name}]`, waitlist `[{id,name,position}]` | 400, 404 |
| `POST /api/events/:id/signups` | `{name, email}` | 201 `{signupId, status, position, cancellationCode}` | 400, 404, 409 |
| `POST /api/events/:id/cancel` | `{cancellationCode}` | 200 `{cancelled, alreadyCancelled, promoted}` | 400, 404 |

#### The transaction boundary

- **Signup** reads the event, checks for a duplicate email, counts confirmed seats and inserts the row as *confirmed* or *waitlisted*. All of that happens in one `BEGIN IMMEDIATE` transaction, which takes SQLite's write lock before reading, so two signups can never both claim the last seat.
- **Cancel** marks the signup cancelled. If it held a seat, the same transaction promotes the waitlisted signup with the lowest id. Cancelling and promoting commit together or not at all.
- **Seats left and positions are never stored.** They're calculated from the rows on every read.

### Assumptions

- **No accounts.** Anyone can create events and sign up. The brief doesn't mention authentication, and organiser roles would be a different product.
- **One active signup per email per event.** Emails are trimmed and lowercased before comparing, so `" Ben@Example.com"` counts as the same person as `ben@example.com`. After cancelling, a person can sign up again and goes to the back of the queue.
- **Names are public, emails are private.** The event page shows names and waitlist positions as the brief asks. Emails and code hashes never appear in any API response or page. A cancellation code is returned only once, in the signup response to the person who signed up, and is shown only to them. It never appears in event data, attendee lists, URLs or logs.
- **Owning a signup means holding its cancellation code.** At signup you get a random 32-byte code. Only its SHA-256 hash is stored. The code is shown once and, if the browser allows it, saved in localStorage, so your own rows get a **Cancel** button. If saving fails, the page says so and asks you to copy the code. Pasting the code into "Have a cancellation code?" works from any other device.
- **The waitlist is first come, first served by registration order**, meaning the database id. It doesn't use browser timestamps.
- **Cancelling from the waitlist** just removes that person and moves everyone behind them up. Only cancelling a confirmed seat triggers a promotion. Cancelling twice changes nothing.
- **Times:** the creator enters local time, which is stored as UTC and shown in each viewer's timezone with its abbreviation.
- **Past events** are allowed and stay listed. Signing up isn't blocked after the start time, to keep the rules small.
- **Near-live, not instant.** Other visitors' changes appear within about 10 seconds while the page is open and visible, or straight away after a reload or your own action.
- **The seeded "full" event's attendees can't be cancelled from the UI**, because their codes were never shown to anyone. Use the empty demo event, or create one, to try the full flow.

### Key decisions and trade-offs

- **Next.js App Router with REST Route Handlers instead of Server Actions.** Server Actions would have been faster to write. I chose an explicit HTTP contract with real status codes (400/404/409), one error shape, and handler tests, with a thin API over a service layer that's easy to test.
- **SQLite with better-sqlite3.** One file, no setup, and real transactions. The trade-off is that it suits a single-server local deployment, not serverless or multiple instances. Moving to Postgres would keep the same service layer and use `SELECT … FOR UPDATE` or a serializable transaction for the same guarantee.
- **The database is the final guard against duplicates.** A partial unique index on `(event_id, email)` covers active signups, so even a missed check in code can't create two active signups.
- **Random cancellation codes instead of "cancel by email".** Cancelling by email would let anyone cancel anyone. Codes need no account or email sending. The trade-off is that a lost code can't be recovered.
- **Next.js 16 Cache Components.** `better-sqlite3` queries finish synchronously, so by default Next would include them in the page it pre-renders at build time. Pages and GET handlers call `await connection()` before reading so data is always fresh, and the pages render inside `<Suspense>` with loading skeletons.
- **Few dependencies:** Next, React, Tailwind, better-sqlite3 and Zod. Vitest is used for tests, and `jiti` lets the concurrency test's worker processes load the TypeScript services. There is no ORM, state library or component library.
- **Live updates by polling, not WebSockets or SSE.** See "Extra feature" below.

### Testing

`npm test` runs 30 tests in 7 files. The service, route-handler, database and concurrency tests run against real temporary SQLite files with no database mocks. The validation and saved-code tests are pure unit tests with no database.

| File | What it proves |
|---|---|
| `tests/signups.test.ts` (5) | At capacity 2 the third signup is waitlisted at #1. Duplicate email with different case or spacing is rejected. Signing up for a missing event saves nothing. The public event data has no emails, codes or hashes. Only the code's hash is stored. |
| `tests/cancel.test.ts` (7) | Cancelling a confirmed person promotes the first waitlisted. Cancelling a waitlisted person promotes nobody and moves positions up. Cancelling with an empty waitlist frees a seat. A wrong code, or another event's code, changes nothing. Cancelling twice doesn't promote twice. Rejoining puts you at the back. **Rollback:** a test-only trigger makes the promotion fail after the cancel has run, and every row stays unchanged. |
| `tests/concurrency.test.ts` (1) | **8 separate Node processes**, each with its own connection to one SQLite file, wait at a ready/go barrier, then send 40 signups at once for the last seat. Exactly one is confirmed, the other 39 get waitlist positions 1–39 with no gaps or duplicates, and there are no `SQLITE_BUSY` errors. |
| `tests/api.test.ts` (8) | The real route handlers: 400 for bad input, broken JSON and malformed ids (`abc`, `1.5`, `0`), 409 for duplicates, 404 for a wrong code, no email in the GET event-detail response, and a `+07:00` start time stored as UTC and listed in true time order. |
| `tests/db.test.ts` (3) | Creating the schema twice is safe, the database rejects capacity 0, and demo data is seeded only once. |
| `tests/validation.test.ts` (3) | Validation errors map to the right form fields. Start times with an offset are normalized to UTC. Event ids must be positive safe integers, so `9007199254740992`, `01`, `1e3` and similar are rejected. |
| `tests/savedCodes.test.ts` (3) | Browser-saved cancel codes are removed only when the page proves that signup was cancelled, so an out-of-date cached page can't delete a newer code. |

**Why these tests:** the real risk in this app is corrupted seat or queue state and leaked private data, not how buttons look. So the tests target allocation, FIFO promotion, cancel ownership, idempotency and duplicate prevention, all with the real SQL and transactions. The route-handler tests pin the HTTP contract.

**Both transaction tests were checked against broken code.** The AI assistant temporarily changed the service, then restored it.
- **Rollback test:** with the cancel transaction removed, it fails, because the person is cancelled and nobody is promoted.
- **Concurrency test:** with a plain deferred transaction instead of `BEGIN IMMEDIATE`, 18–28 of the 40 signups fail with `SQLITE_BUSY`. With no transaction at all, the event overbooks, confirming 5–8 people for one seat.

**Gaps, stated honestly:**
- **Concurrency is tested across processes, not through HTTP.** better-sqlite3 is synchronous, so requests inside one Node process run one at a time anyway; a `Promise.all` race there could never fail. The test races separate processes on the service layer instead.
- **Live updates have no automated test.** They were checked by hand in two independent browser sessions, as described below.
- **The API tests stub only `connection()` from `next/server`**, which throws outside a real Next request. Everything else in each handler runs for real.
- **No automated UI tests.** The UI was checked by hand in a browser. See below for who checked what.

#### Manual verification

**Performed by me (the author), in the browser:**
- Created an event with capacity 1.
- Registered Alice, who was confirmed.
- Bob and Charlie joined the waitlist at positions #1 and #2.
- Cancelling Alice automatically promoted Bob and moved Charlie to #1.
- After refreshing the page, the registration states and cancellation controls were still there.
- I also ran the local verification commands myself.

**Performed by the AI assistant (Claude Code), using its built-in browser:** these checks ran against the production build (`next start`) with `SEATS_DB_PATH` pointing at a scratch database. The app's own `data/` database was not touched.
- Fresh install seeded the two demo events.
- Created an event with capacity 2, and signed up four people (two confirmed, two waitlisted).
- A duplicate email with different case and spacing was rejected.
- Cancelling the first confirmed person promoted the first on the waitlist.
- Cancelled by pasting a code, and cancelled the same code a second time.
- Unknown event URLs showed the 404 page.
- The state survived a reload and a restart of the production server.
- Checked keyboard Tab order and focus handling.
- Checked the layout of all three pages at 1280px and 375px.
- Simulated a browser that refuses to save to localStorage.
- **Live updates**, with two independent sessions (`localhost` and `127.0.0.1`, so each had its own localStorage):
  - Session A signed up Ava for a 1-seat event, and session B signed up Ben, who was waitlisted at #1.
  - With a half-typed name in B's form and focus in that field, A cancelled Ava.
  - About 8 seconds later, without a reload, B showed Ben confirmed with the "You're off the waitlist!" notice and updated counts.
  - The typed text, the focus and B's one-time code were all kept.
  - With the page marked hidden there were no refreshes in 22 seconds. It refreshed at once when shown again.
  - After navigating away, it made no more event-page requests.

**Commands run by the AI assistant:** `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`. It also ran `npm ci` and `npm run typecheck` in a fresh clone.

### Extra feature: live waitlist updates

**Why this one:** the brief's core promise is that the first person on the waitlist is "promoted automatically". Without live updates, a waitlisted person only finds out if they happen to reload. That is the gap users would notice first, and it adds no new data or API.

**How it works:** `LiveRefresh` calls `router.refresh()` every 10 seconds while the tab is visible. It refreshes straight away when the tab becomes visible again, and it clears its timer when you leave the page. `router.refresh()` re-renders the server data but keeps client state, so typed form input, a just-shown cancellation code and keyboard focus survive each refresh. When one of your own waitlisted signups (one whose code this browser saved) shows up as confirmed, a "You're off the waitlist!" notice appears.

**Trade-offs and limits:**
- **Polling, not push.** There is no server process to keep open, no new dependency, and it works on any host, but changes can be up to 10 seconds late.
- **Each poll costs about 3 small requests.** That's the page refresh plus Next.js re-prefetching the two links on the page. That's fine for a demo; at scale, Server-Sent Events would be better.
- **The promotion notice only appears in the browser that holds the signup's code.** Someone who signed up on another device just sees the list update.
- **The original "you joined the waitlist at position #N" message stays visible after promotion.** It holds the one-time cancellation code, so it isn't hidden. The new notice appears above the lists.

### Remaining limitations

- **Event management.** Anyone can create an event. There are no organiser accounts or controls to edit, delete or archive events. Signups stay open after the start time.
- **Abuse prevention.** The app checks email format and uniqueness per event, but never verifies ownership. Without rate limits or bot protection, someone can fill an event with invented addresses or register using another person's email.
- **Privacy.** Attendee names and waitlist positions are public. The duplicate-signup response (HTTP 409) also reveals whether a specific address has an active signup.
- **Cancellation.** Anyone with the code or access to the browser profile that saved it can cancel. If you lose the code and clear browser storage, there's no recovery option.
- **Notifications.** The app sends no email. The event page polls every 10 seconds while visible, and only a browser with the saved code can show a personal promotion notice.
- **Deployment and testing.** The app expects a single server with persistent SQLite storage. The concurrency test exercises the service directly. Browser flows and live updates have only been checked manually.

### What I'd do next with more time

**P1: Reliability and correctness.** These protect the flows the app exists for.
- **End-to-end tests for signup, cancellation and promotion.** These flows are only checked by hand in the browser today. Automated tests would catch UI regressions that the service and API tests can't see.
- **More resilient polling.** If the server can't be reached, a failed poll currently makes Next.js fall back to a full page load. A poll should fail quietly instead, retry with backoff, and recover once the server is back.

**P2: Production readiness.** These are needed before real users, not before a demo.
- **Authentication, authorization and rate limiting.** Today anyone can create events, and nothing limits how many signups one client can make. Organisers should own their events, and signup and cancel need protection against abuse.
- **Structured logging and basic observability.** Track API errors, latency and failed transactions, so problems show up in metrics rather than in user reports.

**P3: Scalability, only when it's needed.**
- **Keep SQLite while it does the job.** A single server with `BEGIN IMMEDIATE` handles this workload correctly, and the concurrency test checks that.
- **Move to PostgreSQL only when real traffic, write contention or a multi-instance deployment calls for it.** Migrating earlier would add operational cost without solving a current problem.

### AI usage

I used Codex for final verification and README edits. I used Claude Code during development, together with the Superpowers workflow: brainstorming the design, writing the plan, implementing with tests written first, and checking in the browser. The working log is in [`docs/AI_USAGE.md`](docs/AI_USAGE.md). The design and plan the AI worked from are in [`docs/superpowers/specs/`](docs/superpowers/specs/2026-12-20-seats-design.md) and [`docs/superpowers/plans/`](docs/superpowers/plans/2026-12-20-seats.md), next to my original [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md).

#### Moments where I rejected, corrected or significantly changed the AI's output

1. **I kept REST APIs instead of Server Actions.** To fit the 3-hour limit, the AI proposed dropping the REST layer and using Next.js Server Actions. I rejected that. This is a fullstack assessment, and I wanted to show API design, HTTP semantics, validation, error handling and separation of concerns. The result is thin Route Handlers over a service layer that is easy to test, with route-handler tests for 400/404/409.
2. **The AI deleted the local demo database while my dev server was running.** During a UI pass, the AI ran `rm -rf data` to see fresh seed data while my dev server on port 3000 still had that SQLite file open. From then on, I told it to never delete or modify the app's database and to verify on a separate temporary database. Every later fresh-install and browser check ran against a scratch `SEATS_DB_PATH`.
3. **I pushed the UI past a generic CRUD look.** The first working UI was functional but plain. I gave two rounds of design direction, limited strictly to the UI: an indigo palette, calendar date tiles, amber rather than red for full events, a collapsible cancel-by-code section, a two-column grid, and a Cancel action on the create form. I also set a 15-minute timebox for the second round.
4. **I kept Node.js 24 as the runtime.** After reading the package requirements, the AI suggested documenting Node 22.12+ instead. I kept Node 24, because the installed ESLint needs at least 22.13 on the Node 22 release line, and 24 is the version actually tested.

#### What I didn't trust and checked myself

I didn't take the waitlist logic, or the AI's reports that it worked, on trust. I checked the core flow myself in the browser:
- Capacity 1, with Alice confirmed and Bob and Charlie waitlisted at #1 and #2.
- Cancelling Alice promoted Bob and moved Charlie to #1.
- The state and the cancellation controls survived a refresh.

I also ran the verification commands locally. Everything else under "Manual verification" was checked by the AI, not by me.

#### Independent reviews and corrections

Two independent reviews ran before submission.

**A fresh-context reviewer agent found no critical issues.** It checked correctness, security and the plan's risky input cases. It raised one important issue:
- **A saved cancel code could be deleted.** The browser-cleanup step could remove a newer signup's cancel code when a cached, out-of-date event page was shown. The fix removes a code only when the page proves that signup was cancelled. A regression test was added.

It also raised:
- **Lost keyboard focus** in the Cancel → Confirm/Keep flow and on form submit. Fixed.
- **Four minor issues**, all fixed afterwards. Start times are normalized to UTC, event ids must be positive safe integers, the cancel-by-code panel no longer collapses when resubmitting, and the create form's Cancel is inert while submitting. Each server-side fix has a regression test.

**A second independent review found three problems:**
- **Typecheck failed on a clean checkout.** `npm run typecheck` failed with `Cannot find name 'LayoutProps'`, because Next.js only generates route types during dev or build. The script now runs `next typegen` first. This was confirmed in a fresh clone.
- **The README overstated privacy and test coverage.** For example, it claimed cancellation codes never appear in any response, but the signup response returns the code once to the person who signed up. The README has been corrected.
- **The cancel-code box said "Saved in this browser" even when saving had failed.** It now says so only when the save worked.

#### Problems the AI caught in its own output

These are listed separately because the AI found them, not me:
- A waitlist confirmation that showed a position that could go out of date.
- A Tab order that didn't match the mobile layout.
- A unit test that passed even with the code broken.
- Next.js 16 rejects the `dynamic` route export under Cache Components. It switched to `await connection()` before database reads, following the docs bundled with Next.js.

### Time spent

Part 2 took approximately **2 hours and 45 minutes** of active working time. That includes planning, implementation, AI-assisted development, independent review, manual testing, the additional integration tests, the optional feature, and final documentation.
