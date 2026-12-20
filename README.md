# Seats

A small event signup app with limited capacity and a fair, first-come-first-served waitlist.

- **Create an event**: title, date and time, capacity.
- **Event page**: details, seats left, confirmed attendees, and the ordered waitlist.
- **Sign up** with name and email. If there's room you're confirmed; otherwise you join the waitlist and see your position.
- **Cancel** your spot. If you held a seat, the first person on the waitlist is promoted automatically, in the same database transaction.

Built for the MOVIQ CONNECT Fullstack Engineer assessment (Part 2).

## Run locally

Requires **Node.js 24** (see `.nvmrc`). No external services. The database is a local SQLite file.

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

## Architecture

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

### The transaction boundary

- **Signup** reads the event, checks for a duplicate email, counts confirmed seats and inserts the row as *confirmed* or *waitlisted*. All of that happens in one `BEGIN IMMEDIATE` transaction, which takes SQLite's write lock before reading, so two signups can never both claim the last seat.
- **Cancel** marks the signup cancelled. If it held a seat, the same transaction promotes the waitlisted signup with the lowest id. Cancelling and promoting commit together or not at all.
- **Seats left and positions are never stored.** They're calculated from the rows on every read.

## Assumptions

- **No accounts.** Anyone can create events and sign up. The brief doesn't mention authentication, and organiser roles would be a different product.
- **One active signup per email per event.** Emails are trimmed and lowercased before comparing, so `" Ben@Example.com"` counts as the same person as `ben@example.com`. After cancelling, a person can sign up again and goes to the back of the queue.
- **Names are public, emails are private.** The event page shows names and waitlist positions as the brief asks. Emails and code hashes never appear in any API response or page. A cancellation code is returned only once, in the signup response to the person who signed up, and is shown only to them. It never appears in event data, attendee lists, URLs or logs.
- **Owning a signup means holding its cancellation code.** At signup you get a random 32-byte code. Only its SHA-256 hash is stored. The code is shown once and, if the browser allows it, saved in localStorage, so your own rows get a **Cancel** button. If saving fails, the page says so and asks you to copy the code. Pasting the code into "Have a cancellation code?" works from any other device.
- **The waitlist is first come, first served by registration order**, meaning the database id. It doesn't use browser timestamps.
- **Cancelling from the waitlist** just removes that person and moves everyone behind them up. Only cancelling a confirmed seat triggers a promotion. Cancelling twice changes nothing.
- **Times:** the creator enters local time, which is stored as UTC and shown in each viewer's timezone with its abbreviation.
- **Past events** are allowed and stay listed. Signing up isn't blocked after the start time, to keep the rules small.
- **Not live.** Other visitors' changes appear after a reload or after your own action.
- **The seeded "full" event's attendees can't be cancelled from the UI**, because their codes were never shown to anyone. Use the empty demo event, or create one, to try the full flow.

## Key decisions and trade-offs

- **Next.js App Router with REST Route Handlers instead of Server Actions.** Server Actions would have been faster to write. I chose an explicit HTTP contract with real status codes (400/404/409), one error shape, and handler tests, with a thin API over a service layer that's easy to test.
- **SQLite with better-sqlite3.** One file, no setup, and real transactions. The trade-off is that it suits a single-server local deployment, not serverless or multiple instances. Moving to Postgres would keep the same service layer and use `SELECT … FOR UPDATE` or a serializable transaction for the same guarantee.
- **The database is the final guard against duplicates.** A partial unique index on `(event_id, email)` covers active signups, so even a missed check in code can't create two active signups.
- **Random cancellation codes instead of "cancel by email".** Cancelling by email would let anyone cancel anyone. Codes need no account or email sending. The trade-off is that a lost code can't be recovered.
- **Next.js 16 Cache Components.** `better-sqlite3` queries finish synchronously, so by default Next would include them in the page it pre-renders at build time. Pages and GET handlers call `await connection()` before reading so data is always fresh, and the pages render inside `<Suspense>` with loading skeletons.
- **Few dependencies:** Next, React, Tailwind, better-sqlite3 and Zod. Vitest is used for tests. There is no ORM, state library or component library.

## Testing

`npm test` runs 28 tests in 6 files. The service, route-handler and database tests run against real temporary SQLite files with no database mocks. The validation and saved-code tests are pure unit tests with no database.

| File | What it proves |
|---|---|
| `tests/signups.test.ts` (5) | At capacity 2 the third signup is waitlisted at #1. Duplicate email with different case or spacing is rejected. Signing up for a missing event saves nothing. The public event data has no emails, codes or hashes. Only the code's hash is stored. |
| `tests/cancel.test.ts` (6) | Cancelling a confirmed person promotes the first waitlisted. Cancelling a waitlisted person promotes nobody and moves positions up. Cancelling with an empty waitlist frees a seat. A wrong code, or another event's code, changes nothing. Cancelling twice doesn't promote twice. Rejoining puts you at the back. |
| `tests/api.test.ts` (8) | The real route handlers: 400 for bad input, broken JSON and malformed ids (`abc`, `1.5`, `0`), 409 for duplicates, 404 for a wrong code, no email in the GET event-detail response, and a `+07:00` start time stored as UTC and listed in true time order. |
| `tests/db.test.ts` (3) | Creating the schema twice is safe, the database rejects capacity 0, and demo data is seeded only once. |
| `tests/validation.test.ts` (3) | Validation errors map to the right form fields. Start times with an offset are normalized to UTC. Event ids must be positive safe integers, so `9007199254740992`, `01`, `1e3` and similar are rejected. |
| `tests/savedCodes.test.ts` (3) | Browser-saved cancel codes are removed only when the page proves that signup was cancelled, so an out-of-date cached page can't delete a newer code. |

**Why these tests:** the real risk in this app is corrupted seat or queue state and leaked private data, not how buttons look. So the tests target allocation, FIFO promotion, cancel ownership, idempotency and duplicate prevention, all with the real SQL and transactions. The route-handler tests pin the HTTP contract.

**Gaps, stated honestly:**
- **No concurrency test.** better-sqlite3 is synchronous inside one Node process, so overlapping HTTP requests are already handled one at a time, and a race test couldn't fail. Correctness across processes relies on `BEGIN IMMEDIATE` plus the unique index.
- **The API tests stub only `connection()` from `next/server`**, which throws outside a real Next request. Everything else in each handler runs for real.
- **No automated UI tests.** I checked the UI by hand in a browser. I ran the full flow below at desktop width, and checked the layout of all three pages at 375px mobile width:
  - created an event with capacity 2
  - signed up four people (two confirmed, two waitlisted)
  - tried a duplicate email with different case and spacing (rejected)
  - cancelled the first person, and the first on the waitlist was promoted
  - cancelled by pasting a code, and cancelled the same code twice
  - opened unknown event URLs (404 page)
  - reloaded the page and restarted the production server, and the data persisted
  - checked keyboard Tab order and visible focus

## Not done / next steps

- **Organiser accounts**, so only the creator can edit or delete events and see attendee emails.
- **Email delivery** for confirmations, the cancellation code, and "you've been promoted" notices.
- **Rate limiting and bot protection** on signup and cancel. Right now anyone can fill an event with fake emails.
- **Hide whether an email is already signed up.** The 409 duplicate response lets anyone check whether a given email is signed up for an event. Fixing this needs email-based confirmation instead of an instant result.
- **Email verification**, so one person can't hold several seats using several addresses.
- **Closing signups at the event's start time**, and an archive of past events.
- **Live updates** (Server-Sent Events or polling), so a waitlisted person sees their promotion without reloading.
- **Postgres for multi-instance deployment**, plus end-to-end tests with Playwright.

## AI usage

I used Claude Code throughout: for brainstorming the design, writing the plan, implementation with tests written first, and browser checks. The working log is in [`docs/AI_USAGE.md`](docs/AI_USAGE.md). The design and plan it worked from are in [`docs/superpowers/specs/`](docs/superpowers/specs/2026-12-20-seats-design.md) and [`docs/superpowers/plans/`](docs/superpowers/plans/2026-12-20-seats.md), next to my original [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md).

Moments where I rejected or changed what the AI produced:

1. **REST API instead of Server Actions.** To save time, the AI proposed replacing the API layer with Next.js Server Actions. I rejected that because I wanted the submission to show API design, HTTP semantics, validation and error handling. It now uses thin Route Handlers over a service layer, plus route-handler tests.
   <!-- TODO(candidate): add how you verified / any detail in your own words -->
2. **The UI looked like a generic CRUD demo.** The first working UI was functional but plain. I sent two rounds of design direction: an indigo palette, calendar date tiles, amber instead of red for "full", a collapsible cancel-by-code section, and a two-column grid. It now reads as a product rather than an admin screen.
   <!-- TODO(candidate): your own words -->
3. **It deleted the local dev database.** During the design pass, the AI deleted `data/` to see fresh demo data while my dev server was still running. For final verification I told it to use a separate temporary database and never delete or change the app's database. The fresh-install check described under Testing ran against a scratch `SEATS_DB_PATH`.
   <!-- TODO(candidate): confirm / adjust -->

What I didn't trust and checked myself:

<!-- TODO(candidate): list what you personally checked, e.g. reading the two transaction functions in src/lib/signups.service.ts, trying the waitlist flow in the browser, confirming no emails appear in API responses. -->

The AI also caught and fixed some of its own mistakes, which I reviewed:
- A waitlist message that showed an outdated position.
- A Tab order that didn't match the mobile layout.
- A unit test that passed even with the code broken.
- A Next.js 16 caching problem, where `dynamic` exports aren't allowed under Cache Components. It switched to `connection()`, following the docs bundled with Next.js.

## Time spent

<!-- TODO(candidate): actual elapsed time, e.g. "about X hours: planning Y, build Z, review W" -->

## Part 1: Written answers

<!-- TODO(candidate): answers to the four Part 1 questions (3–6 sentences each) and links to your GitHub/portfolio. -->
