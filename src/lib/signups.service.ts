import { createHash, randomBytes } from "node:crypto";
import { SqliteError } from "better-sqlite3";
import type { Db } from "./db";
import { AppError } from "./errors";
import type { CancelResult, SignupResult } from "./types";

export const hashCode = (code: string) => createHash("sha256").update(code).digest("hex");

const duplicate = () =>
  new AppError("conflict", "duplicate_signup", "This email is already signed up for this event.");

export function signUp(db: Db, eventId: number, input: { name: string; email: string }): SignupResult {
  const email = input.email.trim().toLowerCase();
  const code = randomBytes(32).toString("base64url");

  const run = db.transaction((): Omit<SignupResult, "cancellationCode"> => {
    const event = db.prepare("SELECT capacity FROM events WHERE id = ?").get(eventId) as
      | { capacity: number }
      | undefined;
    if (!event) throw new AppError("not_found", "event_not_found", "Event not found.");

    const active = db
      .prepare("SELECT 1 FROM signups WHERE event_id = ? AND email = ? AND status != 'cancelled'")
      .get(eventId, email);
    if (active) throw duplicate();

    const confirmed = db
      .prepare("SELECT COUNT(*) FROM signups WHERE event_id = ? AND status = 'confirmed'")
      .pluck()
      .get(eventId) as number;
    const status = confirmed < event.capacity ? "confirmed" : "waitlisted";

    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO signups (event_id, name, email, status, cancellation_token_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(eventId, input.name.trim(), email, status, hashCode(code), new Date().toISOString());
    const signupId = Number(lastInsertRowid);

    const position =
      status === "waitlisted"
        ? (db
            .prepare("SELECT COUNT(*) FROM signups WHERE event_id = ? AND status = 'waitlisted' AND id <= ?")
            .pluck()
            .get(eventId, signupId) as number)
        : null;
    return { signupId, status, position };
  });

  try {
    // BEGIN IMMEDIATE: take the write lock before reading the seat count.
    return { ...run.immediate(), cancellationCode: code };
  } catch (e) {
    // The partial unique index is the final guard against duplicate active emails.
    if (e instanceof SqliteError && e.code === "SQLITE_CONSTRAINT_UNIQUE" && e.message.includes("email")) throw duplicate();
    throw e;
  }
}

export function cancelSignup(db: Db, eventId: number, cancellationCode: string): CancelResult {
  // Cancel and promotion commit together or not at all.
  return db
    .transaction((): CancelResult => {
      const signup = db
        .prepare("SELECT id, status FROM signups WHERE event_id = ? AND cancellation_token_hash = ?")
        .get(eventId, hashCode(cancellationCode)) as { id: number; status: string } | undefined;
      if (!signup) throw new AppError("not_found", "invalid_code", "No signup matches this cancellation code.");
      if (signup.status === "cancelled") return { cancelled: true, alreadyCancelled: true, promoted: false };

      db.prepare("UPDATE signups SET status = 'cancelled', cancelled_at = ? WHERE id = ?").run(
        new Date().toISOString(),
        signup.id,
      );
      let promoted = false;
      if (signup.status === "confirmed") {
        promoted =
          db
            .prepare(
              `UPDATE signups SET status = 'confirmed' WHERE id = (
                 SELECT id FROM signups WHERE event_id = ? AND status = 'waitlisted' ORDER BY id LIMIT 1)`,
            )
            .run(eventId).changes === 1;
      }
      return { cancelled: true, alreadyCancelled: false, promoted };
    })
    .immediate();
}
