import { describe, expect, test } from "vitest";
import { openDb } from "@/lib/db";
import { tempDbPath } from "./helpers";

describe("openDb", () => {
  test("openDb is idempotent", () => {
    const path = tempDbPath();
    openDb(path).close();
    const db = openDb(path);
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .pluck()
      .all();
    expect(tables).toEqual(expect.arrayContaining(["events", "signups"]));
  });

  test("rejects capacity 0 at the database level", () => {
    const db = openDb(tempDbPath());
    expect(() =>
      db
        .prepare("INSERT INTO events (title, starts_at, capacity, created_at) VALUES ('x', '2030-01-01T00:00:00.000Z', 0, 'now')")
        .run(),
    ).toThrow(/CHECK/);
  });
});

describe("seedIfEmpty", () => {
  test("seedIfEmpty seeds once", async () => {
    const { seedIfEmpty } = await import("@/lib/seed");
    const { listEvents, getEventSnapshot } = await import("@/lib/events.service");
    const db = openDb(tempDbPath());
    seedIfEmpty(db);
    seedIfEmpty(db);
    const events = listEvents(db);
    expect(events.map((e) => e.title)).toEqual(["Hands-on Pottery Workshop", "Founders Breakfast: Fundraising Q&A"]);
    const full = getEventSnapshot(db, events[1].id)!;
    expect(full.confirmed).toHaveLength(2);
    expect(full.waitlist).toHaveLength(1);
    expect(getEventSnapshot(db, events[0].id)!.confirmed).toHaveLength(0);
  });
});
