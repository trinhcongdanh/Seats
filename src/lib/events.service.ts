import type { Db } from "./db";
import type { EventSnapshot, EventSummary } from "./types";

interface EventRow {
  id: number;
  title: string;
  starts_at: string;
  capacity: number;
  confirmed_count: number;
}

const SUMMARY_SQL = `
  SELECT e.id, e.title, e.starts_at, e.capacity,
    (SELECT COUNT(*) FROM signups s WHERE s.event_id = e.id AND s.status = 'confirmed') AS confirmed_count
  FROM events e`;

const toSummary = (r: EventRow): EventSummary => ({
  id: r.id,
  title: r.title,
  startsAt: r.starts_at,
  capacity: r.capacity,
  seatsLeft: r.capacity - r.confirmed_count,
});

export function createEvent(db: Db, input: { title: string; startsAt: string; capacity: number }): EventSummary {
  const { lastInsertRowid } = db
    .prepare("INSERT INTO events (title, starts_at, capacity, created_at) VALUES (?, ?, ?, ?)")
    .run(input.title, input.startsAt, input.capacity, new Date().toISOString());
  return { id: Number(lastInsertRowid), ...input, seatsLeft: input.capacity };
}

export function listEvents(db: Db): EventSummary[] {
  return (db.prepare(`${SUMMARY_SQL} ORDER BY e.starts_at, e.id`).all() as EventRow[]).map(toSummary);
}

export function getEventSnapshot(db: Db, eventId: number): EventSnapshot | null {
  // One read transaction so counts and lists come from the same state.
  return db.transaction(() => {
    const row = db.prepare(`${SUMMARY_SQL} WHERE e.id = ?`).get(eventId) as EventRow | undefined;
    if (!row) return null;
    const people = db
      .prepare("SELECT id, name, status FROM signups WHERE event_id = ? AND status != 'cancelled' ORDER BY id")
      .all(eventId) as { id: number; name: string; status: string }[];
    const confirmed = people.filter((p) => p.status === "confirmed").map(({ id, name }) => ({ id, name }));
    const waitlist = people
      .filter((p) => p.status === "waitlisted")
      .map(({ id, name }, i) => ({ id, name, position: i + 1 }));
    return { ...toSummary(row), confirmedCount: row.confirmed_count, confirmed, waitlist };
  })();
}
