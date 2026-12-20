# AI usage log

Working log kept during the build. Only real incidents; the candidate curates these into the README.

- Date: 2026-12-20
- Planning/brainstorming started: (candidate to fill)
- Implementation started: 23:58

## Entries

<!--
Task / timestamp:
AI's actual suggestion:
Why I rejected or changed it:
What I implemented instead:
How I personally verified the change:
-->

### 1. Server Actions vs REST (design, 2026-12-20)
- AI's actual suggestion: replace the REST API phase with Next.js Server Actions to save ~25 minutes.
- Why I rejected it: (candidate's words) wanted to demonstrate API design, HTTP semantics, validation, error handling and separation of concerns.
- What I implemented instead: thin Route Handlers over a testable service layer, plus route-handler tests.
- How I verified: (candidate to fill)

### Things the AI caught in its own output during the build (for the candidate to verify/curate)
- Waitlist success message showed a position that went stale after another cancellation; reworded to "joined at position #N".
- Hiding a stale signup confirmation would have hidden the one-time cancel code if localStorage is disabled; now only hidden when the code was actually saved.
- Mobile layout used CSS `order`, so keyboard Tab order didn't match what's on screen; fixed DOM order.
- A first unit test for form-error mapping passed even with the code broken; rewritten.

### 2. UI looked like a generic CRUD demo (Tasks 6–7 and refinement)
- AI's actual output: a functional, plain Tailwind UI.
- What I changed: two rounds of design direction (indigo palette, calendar date tiles, amber not red for "full", collapsible cancel-by-code, two-column grid, Cancel on the create form, no redundant header button).
- How I verified: (candidate to fill)

### 3. AI deleted the local dev database (refinement pass)
- What happened: to see fresh seed data, the AI ran `rm -rf data` while my dev server on :3000 still had that database open.
- What I changed: for final verification I told it to use a separate temporary database and never delete or modify the app database. The fresh-install check ran with `SEATS_DB_PATH` set to a scratch file.
- How I verified: (candidate to fill)
