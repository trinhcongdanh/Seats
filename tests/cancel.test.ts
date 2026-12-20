import { describe, expect, test } from "vitest";
import { AppError } from "@/lib/errors";
import { createEvent, getEventSnapshot } from "@/lib/events.service";
import { cancelSignup, signUp } from "@/lib/signups.service";
import { tempDb } from "./helpers";

type Db = ReturnType<typeof tempDb>;
const event = (db: Db, capacity: number) =>
  createEvent(db, { title: "Meetup", startsAt: "2030-01-01T18:00:00.000Z", capacity }).id;
const join = (db: Db, id: number, name: string) => signUp(db, id, { name, email: `${name}@x.com` }).cancellationCode;
const names = (db: Db, id: number) => {
  const s = getEventSnapshot(db, id)!;
  return { confirmed: s.confirmed.map((p) => p.name), waitlist: s.waitlist.map((p) => `${p.name}#${p.position}`) };
};
const errorCode = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof AppError ? e.code : `non-AppError: ${e}`;
  }
  return "no error";
};

describe("cancelSignup", () => {
  test("cancelling a confirmed signup promotes the first waitlisted", () => {
    const db = tempDb();
    const id = event(db, 1);
    const [a] = ["A", "B", "C"].map((n) => join(db, id, n));
    expect(cancelSignup(db, id, a)).toEqual({ cancelled: true, alreadyCancelled: false, promoted: true });
    expect(names(db, id)).toEqual({ confirmed: ["B"], waitlist: ["C#1"] });
  });

  test("cancelling a waitlisted signup promotes nobody and shifts positions", () => {
    const db = tempDb();
    const id = event(db, 1);
    const codes = ["A", "B", "C", "D"].map((n) => join(db, id, n));
    expect(cancelSignup(db, id, codes[2]).promoted).toBe(false);
    expect(names(db, id)).toEqual({ confirmed: ["A"], waitlist: ["B#1", "D#2"] });
  });

  test("cancelling confirmed with empty waitlist frees a seat", () => {
    const db = tempDb();
    const id = event(db, 2);
    const [a] = ["A", "B"].map((n) => join(db, id, n));
    expect(cancelSignup(db, id, a).promoted).toBe(false);
    expect(getEventSnapshot(db, id)!.seatsLeft).toBe(1);
  });

  test("invalid code or another event's code changes nothing", () => {
    const db = tempDb();
    const e1 = event(db, 1);
    const e2 = event(db, 1);
    const a = join(db, e1, "A");
    join(db, e1, "B");
    join(db, e2, "C");
    const before = [getEventSnapshot(db, e1), getEventSnapshot(db, e2)];
    expect(errorCode(() => cancelSignup(db, e1, "not-a-real-code"))).toBe("invalid_code");
    expect(errorCode(() => cancelSignup(db, e2, a))).toBe("invalid_code");
    expect([getEventSnapshot(db, e1), getEventSnapshot(db, e2)]).toEqual(before);
  });

  test("repeat cancel is idempotent and does not promote twice", () => {
    const db = tempDb();
    const id = event(db, 1);
    const [a] = ["A", "B", "C"].map((n) => join(db, id, n));
    cancelSignup(db, id, a);
    expect(cancelSignup(db, id, a)).toEqual({ cancelled: true, alreadyCancelled: true, promoted: false });
    expect(names(db, id)).toEqual({ confirmed: ["B"], waitlist: ["C#1"] });
  });

  test("rejoining after cancel goes to the back of the queue", () => {
    const db = tempDb();
    const id = event(db, 1);
    const [a, b] = ["A", "B"].map((n) => join(db, id, n));
    cancelSignup(db, id, b);
    const again = signUp(db, id, { name: "B", email: "B@x.com" });
    expect(again.status).toBe("waitlisted");
    expect(again.position).toBe(1);
    expect(again.cancellationCode).not.toBe(b);
    expect(signUp(db, id, { name: "C", email: "C@x.com" }).position).toBe(2);
    cancelSignup(db, id, a);
    expect(names(db, id)).toEqual({ confirmed: ["B"], waitlist: ["C#1"] });
  });
});

describe("cancel + promotion atomicity", () => {
  test("if promotion fails, the cancellation is rolled back and nothing changes", () => {
    const db = tempDb();
    const id = event(db, 1);
    const [a] = ["A", "B", "C"].map((n) => join(db, id, n));
    const rows = () => db.prepare("SELECT id, status, cancelled_at FROM signups ORDER BY id").all();
    const before = rows();
    // Test-only fault injection: the promotion UPDATE (waitlisted → confirmed) aborts mid-transaction,
    // after the cancel UPDATE has already run inside it.
    db.exec(`CREATE TRIGGER fail_promotion BEFORE UPDATE OF status ON signups
             WHEN OLD.status = 'waitlisted' AND NEW.status = 'confirmed'
             BEGIN SELECT RAISE(ABORT, 'injected promotion failure'); END`);

    expect(() => cancelSignup(db, id, a)).toThrow("injected promotion failure");
    expect(rows()).toEqual(before);
    expect(names(db, id)).toEqual({ confirmed: ["A"], waitlist: ["B#1", "C#2"] });

    // Once the fault is gone the same code still works, so it was not consumed by the failed attempt.
    db.exec("DROP TRIGGER fail_promotion");
    expect(cancelSignup(db, id, a).promoted).toBe(true);
  });
});
