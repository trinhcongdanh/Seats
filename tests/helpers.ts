import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";
import { openDb, type Db } from "@/lib/db";

// One temp root per test file; removed (and only it) when that file's tests finish.
const root = mkdtempSync(join(tmpdir(), "seats-test-"));
const opened: Db[] = [];
let n = 0;

afterAll(() => {
  for (const db of opened) if (db.open) db.close();
  rmSync(root, { recursive: true, force: true });
});

export const tempDbPath = () => join(root, `db-${++n}`, "test.db");
export const tempDb = () => {
  const db = openDb(tempDbPath());
  opened.push(db);
  return db;
};
