# Part 1 — Written Questions

## 1. Describe a time the requirements were unclear. What did you do?

While working on Transvora, I encountered unclear requirements around vehicle dispatch, particularly vehicle availability, reassignment, and conflicting requests. Instead of making assumptions and immediately implementing the feature, I discussed these scenarios with the Product Owner and operations team. We clarified vehicle eligibility, restrictions on reassignment, and how conflicting requests should be handled. I then documented the shipment state transitions and converted the agreed business rules into testable acceptance criteria before implementing the feature.

## 2. Tell us about a time AI-generated code was wrong or risky. How did you catch it and what did you do?

While implementing vehicle assignment in Transvora, an AI-generated solution used a check-then-act approach: it checked vehicle availability before assigning the vehicle. During code review, I identified a race condition where concurrent requests could both pass the availability check and assign the same vehicle. I replaced that approach with a PostgreSQL transaction using pessimistic locking (`SELECT FOR UPDATE`) to make the availability check and assignment atomic. I added integration tests that simulated concurrent dispatch requests and verified that only one conflicting assignment could succeed.

## 3. What is the fastest you have shipped something real? What did you choose to skip or defer to get there?

One of my fastest deliveries was an email notification pipeline for Transvora, which I shipped in about three days using the Transactional Outbox pattern, BullMQ, and Redis. I focused on reliable event delivery and idempotent processing rather than building a comprehensive notification platform. I deferred advanced notification preferences, customizable email templates, and a dedicated monitoring dashboard. Another example was a Video Summarizer MVP that I built in about one week using Gemini and Server-Sent Events (SSE). I prioritized the core summarization workflow and progress updates while deferring advanced analytics, additional export formats, and non-essential UI refinements.

## 4. How do you keep quality high when AI makes it easy to produce a lot of code quickly?

I use tools such as Claude and OpenAI Codex, together with the Superpowers workflow, to accelerate development without giving up ownership of the result. I start by clarifying requirements, reviewing the proposed design, and breaking implementation into small, independently verifiable tasks. I use test-driven development where appropriate and review generated code for correctness, security, concurrency, maintainability, and unnecessary complexity. Before shipping, I verify the result through automated tests, type checking, code review, and runtime checks rather than relying on AI's confidence in its own output.
