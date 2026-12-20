import { beforeEach, describe, expect, test, vi } from "vitest";
import { GET as getEvent } from "@/app/api/events/[eventId]/route";
import { POST as cancel } from "@/app/api/events/[eventId]/cancel/route";
import { POST as signup } from "@/app/api/events/[eventId]/signups/route";
import { POST as createEventRoute, GET as listEventsRoute } from "@/app/api/events/route";
import { getDb } from "@/lib/db";
import { createEvent } from "@/lib/events.service";
import { tempDbPath } from "./helpers";

// connection() only works inside a real Next request; it just marks the read as request-time.
vi.mock("next/server", () => ({ connection: async () => {} }));

let eventId: number;
const ctx = (id: string | number) => ({ params: Promise.resolve({ eventId: String(id) }) });
const post = (body: unknown) =>
  new Request("http://test/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const errorOf = async (res: Response) => ({ status: res.status, ...(await res.json()).error });

beforeEach(() => {
  process.env.SEATS_DB_PATH = tempDbPath();
  eventId = createEvent(getDb(), { title: "API", startsAt: "2030-01-01T18:00:00.000Z", capacity: 1 }).id;
});

describe("route handlers", () => {
  test("POST /api/events with capacity 0 → 400 invalid_input", async () => {
    const res = await createEventRoute(post({ title: "X", startsAt: "2030-01-01T18:00:00.000Z", capacity: 0 }));
    const err = await errorOf(res);
    expect(err).toMatchObject({ status: 400, code: "invalid_input" });
    expect(typeof err.message).toBe("string");
  });

  test("POST signups with missing email → 400 invalid_input", async () => {
    expect(await errorOf(await signup(post({ name: "A" }), ctx(eventId)))).toMatchObject({
      status: 400,
      code: "invalid_input",
    });
  });

  test("malformed JSON → 400 invalid_json", async () => {
    expect(await errorOf(await signup(post("{not json"), ctx(eventId)))).toMatchObject({
      status: 400,
      code: "invalid_json",
    });
  });

  test("non-numeric or zero event id → 400 invalid_id", async () => {
    for (const id of ["abc", "1.5", "0"]) {
      expect(await errorOf(await getEvent(new Request("http://test"), ctx(id)))).toMatchObject({
        status: 400,
        code: "invalid_id",
      });
    }
  });

  test("duplicate signup → 409 duplicate_signup", async () => {
    const first = await signup(post({ name: "A", email: "a@x.com" }), ctx(eventId));
    expect(first.status).toBe(201);
    expect((await first.json()).cancellationCode).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await errorOf(await signup(post({ name: "A", email: "a@x.com" }), ctx(eventId)))).toMatchObject({
      status: 409,
      code: "duplicate_signup",
    });
  });

  test("wrong cancellation code → 404 invalid_code", async () => {
    expect(await errorOf(await cancel(post({ cancellationCode: "nope" }), ctx(eventId)))).toMatchObject({
      status: 404,
      code: "invalid_code",
    });
  });

  test("GET event detail contains no email", async () => {
    await signup(post({ name: "A", email: "private@x.com" }), ctx(eventId));
    const res = await getEvent(new Request("http://test"), ctx(eventId));
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('"name":"A"');
    expect(text).not.toContain("private@x.com");
  });
});

describe("event timestamps", () => {
  test("POST /api/events stores startsAt as UTC and lists in true chronological order", async () => {
    // 01:00 at +07:00 is 18:00Z the previous day: earlier than the 20:00Z event.
    await createEventRoute(post({ title: "Later", startsAt: "2026-12-24T20:00:00Z", capacity: 1 }));
    const res = await createEventRoute(post({ title: "Earlier", startsAt: "2026-12-25T01:00:00+07:00", capacity: 1 }));
    expect(res.status).toBe(201);
    expect((await res.json()).startsAt).toBe("2026-12-24T18:00:00.000Z");
    const titles = (await (await listEventsRoute()).json()).map((e: { title: string }) => e.title);
    expect(titles.indexOf("Earlier")).toBeLessThan(titles.indexOf("Later"));
  });
});
