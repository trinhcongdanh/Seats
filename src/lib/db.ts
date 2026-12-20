import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { seedIfEmpty } from "./seed";

export type Db = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS signups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('confirmed', 'waitlisted', 'cancelled')),
  cancellation_token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  cancelled_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS signups_active_email
  ON signups (event_id, email) WHERE status IN ('confirmed', 'waitlisted');
CREATE INDEX IF NOT EXISTS signups_event_status ON signups (event_id, status, id);
`;

export function openDb(path: string): Db {
  mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 2000");
  db.exec(SCHEMA);
  return db;
}

let cached: { path: string; db: Db } | undefined;

/** App-wide connection; re-opens if SEATS_DB_PATH changes (used by route-handler tests). */
export function getDb(): Db {
  const path = process.env.SEATS_DB_PATH ?? "data/seats.db";
  if (cached?.path !== path) {
    const db = openDb(path);
    seedIfEmpty(db);
    cached = { path, db };
  }
  return cached.db;
}
