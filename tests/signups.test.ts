import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { AppError } from "@/lib/errors";
import { createEvent, getEventSnapshot } from "@/lib/events.service";
import { signUp } from "@/lib/signups.service";
import { tempDb } from "./helpers";

const event = (db: ReturnType<typeof tempDb>, capacity: number) =>
  createEvent(db, { title: "Meetup", startsAt: "2030-01-01T18:00:00.000Z", capacity }).id;

const errorCode = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof AppError ? e.code : `non-AppError: ${e}`;
  }
  return "no error";
};

describe("signUp", () => {
  test("capacity 2: third signup is waitlisted at position 1", () => {
    const db = tempDb();
    const id = event(db, 2);
    const results = ["a", "b", "c"].map((n) => signUp(db, id, { name: n, email: `${n}@x.com` }));
    expect(results.map((r) => r.status)).toEqual(["confirmed", "confirmed", "waitlisted"]);
    expect(results[2].position).toBe(1);
    expect(results[0].position).toBeNull();
    const snap = getEventSnapshot(db, id)!;
    expect(snap.seatsLeft).toBe(0);
    expect(snap.confirmed).toHaveLength(2);
    expect(snap.waitlist).toEqual([{ id: results[2].signupId, name: "c", position: 1 }]);
  });

  test("same email with different case/whitespace is rejected", () => {
    const db = tempDb();
    const id = event(db, 5);
    signUp(db, id, { name: "A", email: "a@x.com" });
    expect(errorCode(() => signUp(db, id, { name: "A2", email: "  A@X.com " }))).toBe("duplicate_signup");
    expect(getEventSnapshot(db, id)!.confirmed).toHaveLength(1);
  });

  test("signup to a missing event is rejected", () => {
    const db = tempDb();
    expect(errorCode(() => signUp(db, 999, { name: "A", email: "a@x.com" }))).toBe("event_not_found");
    expect(db.prepare("SELECT COUNT(*) FROM signups").pluck().get()).toBe(0);
  });

  test("public snapshot exposes no private fields", () => {
    const db = tempDb();
    const id = event(db, 2);
    const codes = ["a", "b", "c"].map((n) => signUp(db, id, { name: n, email: `${n}@secret.com` }).cancellationCode);
    const json = JSON.stringify(getEventSnapshot(db, id));
    expect(json).not.toMatch(/secret\.com|email|hash/i);
    for (const code of codes) expect(json).not.toContain(code);
  });

  test("returns a 43-char base64url code and stores only its hash", () => {
    const db = tempDb();
    const id = event(db, 1);
    const { cancellationCode, signupId } = signUp(db, id, { name: "A", email: "a@x.com" });
    expect(cancellationCode).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const stored = db.prepare("SELECT cancellation_token_hash FROM signups WHERE id = ?").pluck().get(signupId);
    expect(stored).toBe(createHash("sha256").update(cancellationCode).digest("hex"));
    expect(stored).not.toBe(cancellationCode);
  });
});
