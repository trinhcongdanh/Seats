# AI usage log

The working log behind the README's "AI usage" section. **Tools:** Claude Code with the Superpowers workflow (brainstorm → design doc → plan → test-first implementation → review).

Each entry says who did what. "I" is the author. "The AI" is Claude Code.

## Build timeline (clock times seen by the AI during the session, 2026-12-20/21)

These are not the total time spent. Planning and the author's own work are not included. See the README's "Time spent".

| Clock time | Milestone (commit) |
|---|---|
| 23:58 | Plan committed; implementation started on branch `build/seats` (`d6f2502`) |
| 00:01 | Scaffold and tooling (`5a7ef4e`) |
| 00:04 | Database, signup, cancel with promotion, 14 tests (`083854e`) |
| 00:08 | REST API with route-handler tests (`d91c00f`) |
| 00:21 | Pages and the signup/cancel UI (`bfb8e15`) |
| 00:33 | UI refinement pass (`d5aa196`) |
| 00:39 | README (`74c5c7e`) |
| 00:44 | Fixes from the first independent review (`b9f3b4c`) |
| 00:49 | Minor review fixes (`424020d`) |
| 00:59 | Second review's fixes (`441ef43`) |
| 01:42–01:49 | Final improvement pass, which I scoped: rollback test (`42f1df4`), multi-process concurrency test (`ed1a952`), live updates (`28bef81`), then docs |

## Entries

### 1. REST APIs instead of Server Actions (design)
- **What the AI suggested:** replace the planned REST API phase with Next.js Server Actions, to save about 25 minutes of the 3-hour budget.
- **What I decided:** keep REST with Next.js Route Handlers. This is a fullstack assessment, and I wanted to show API design, HTTP semantics, validation, error handling and separation of concerns.
- **What was built:** thin handlers (parse → Zod → service → error map) over a service layer, one error shape `{ error: { code, message } }`, and route-handler tests for 400/404/409.

### 2. Demo database deleted while my dev server was running (UI refinement)
- **What happened:** to see the new seed data, the AI ran `rm -rf data` while my dev server on port 3000 still had that SQLite file open.
- **What I decided:** never delete or modify the app's database again; use a separate temporary database for every fresh-install and browser check.
- **What changed afterwards:** all later checks ran on a production build (`next start`) with `SEATS_DB_PATH` pointing at a scratch file. Before submission, `data/`, `*.db`, `*.db-wal` and `*.db-shm` were confirmed as gitignored and absent from history.

### 3. UI direction (Tasks 6–7 and a refinement pass)
- **What the AI produced:** a functional but plain Tailwind UI.
- **What I changed:** two rounds of design direction. These covered an indigo palette, calendar date tiles, amber instead of red for full events, a collapsible cancel-by-code section, a two-column grid, and a Cancel action on the create form. I limited it to UI changes only (no new features, API or schema changes) and set a 15-minute timebox for the second round.

### 4. Node.js version (final preparation)
- **What the AI suggested:** document "Node 22.12+ (tested on 24)" based on the better-sqlite3 and Vitest requirements.
- **What I decided:** keep Node.js 24 as the documented and tested runtime. The installed ESLint (10.17) requires `^22.13.0` on the Node 22 line, so 22.12 would have been wrong.

### 5. First independent review (fresh-context reviewer agent)
- **Result:** no critical issues; correctness, transactions and privacy were confirmed.
- **Important:** a cached, out-of-date event page could delete a newer signup's saved cancel code. **Fix:** remove a code only when the page proves that signup was cancelled, plus a regression test in `tests/savedCodes.test.ts`.
- **Keyboard focus** was lost in the Cancel → Confirm/Keep flow and on submit. **Fix:** move focus to Keep and then to the result message; use read-only inputs while sending.
- **Minor, fixed afterwards:** start times are normalized to UTC; event ids must be positive safe integers; the cancel-by-code panel no longer collapses when resubmitting; the create form's Cancel is inert while submitting. The first two have regression tests.

### 6. Second independent review
- **Clean-checkout typecheck:** `npm run typecheck` failed in a fresh clone with `Cannot find name 'LayoutProps'`, because Next.js generates route types only during dev or build. **Fix:** `next typegen && tsc --noEmit`, confirmed in a fresh clone.
- **README accuracy:** the README claimed cancellation codes never appear in any response, but the signup response returns the code once to the person who signed up. It also overstated which tests use SQLite and which screen sizes the full flow was checked at. **Fix:** corrected the README.
- **Storage message:** the cancel-code box said "Saved in this browser" even when localStorage refused the save. **Fix:** a different message asks the user to copy the code now.

### 7. Final improvement pass (scoped by me)
- **What I asked for:** a rollback test, a concurrency test with real separate processes (explicitly not `Promise.all` inside one process), live waitlist updates by polling with no new dependencies, and docs.
- **How the AI showed the tests mean something:** it temporarily broke the service and watched each test fail. Without the cancel transaction, the rollback test fails. With a deferred transaction, the concurrency test fails with `SQLITE_BUSY`. With no transaction, it fails by overbooking.
- **What the AI found and documented rather than changed:**
  - Each poll also re-prefetches the page's two links, so it costs about 3 requests.
  - The browser pane can't hide a tab, so the pause was checked by simulating a `visibilitychange` event.
  - Headless Chrome won't lay out a 390px page, so the mobile screenshot was dropped.

### 8. Problems the AI caught in its own output
- The waitlist confirmation showed a position that could go out of date. It now reads "joined at position #N".
- Hiding an out-of-date confirmation would also have hidden the one-time code when localStorage is disabled. It is now hidden only when the code was actually saved.
- The mobile layout used CSS `order`, so Tab order didn't match the screen. The DOM order was fixed.
- A unit test for form-error mapping passed even with the code broken. It was rewritten.
- Next.js 16 Cache Components rejects `export const dynamic`. It switched to `await connection()` before synchronous SQLite reads, as the docs bundled with Next.js describe.

## Verification: who did what

**Me (the author):**
- In the browser, created an event with capacity 1 and registered Alice (confirmed).
- Bob and Charlie joined the waitlist at #1 and #2.
- Cancelling Alice promoted Bob and moved Charlie to #1.
- After a refresh, registration states and cancellation controls persisted.
- I also ran the local verification commands.

**The AI:** the automated suite, lint, typecheck and production build, plus browser checks on the production build with a scratch database. The full list is in the README under "Manual verification".
