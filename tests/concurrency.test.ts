import { fork, type ChildProcess } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { openDb } from "@/lib/db";
import { createEvent, getEventSnapshot } from "@/lib/events.service";
import { signUp } from "@/lib/signups.service";
import { tempDbPath } from "./helpers";

// better-sqlite3 is synchronous, so concurrent requests inside one Node process are serialized anyway.
// Real contention needs separate processes, each with its own connection to the same database file.
const WORKERS = 8;
const PER_WORKER = 5;
const WORKER = join(__dirname, "workers", "signup-worker.mjs");

let children: ChildProcess[] = [];
let dir = "";
afterEach(() => {
  for (const c of children) if (c.exitCode === null) c.kill("SIGKILL");
  children = [];
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const once = <T>(child: ChildProcess, pick: (m: unknown) => boolean) =>
  new Promise<T>((resolve, reject) => {
    child.on("message", (m) => pick(m) && resolve(m as T));
    child.once("error", reject);
    child.once("exit", (code) => reject(new Error(`worker exited early with code ${code}`)));
  });

test(
  `${WORKERS} processes racing for the last seat never overbook and queue the rest in order`,
  async () => {
    const dbPath = tempDbPath();
    dir = dirname(dbPath);
    const db = openDb(dbPath);
    const eventId = createEvent(db, { title: "Race", startsAt: "2030-01-01T18:00:00.000Z", capacity: 4 }).id;
    for (const n of ["a", "b", "c"]) signUp(db, eventId, { name: n, email: `${n}@example.test` }); // 1 seat left

    children = Array.from({ length: WORKERS }, (_, w) =>
      fork(WORKER, [dbPath, String(eventId), String(w), String(PER_WORKER)], { stdio: ["ignore", "inherit", "inherit", "ipc"] }),
    );
    // Barrier: every worker has loaded the code and opened its connection before any of them starts.
    await Promise.all(children.map((c) => once(c, (m) => m === "ready")));
    const done = children.map((c) => once<{ status?: string; position?: number | null; error?: string }[]>(c, Array.isArray));
    for (const c of children) c.send("go");
    const results = (await Promise.all(done)).flat();

    expect(results.filter((r) => r.error)).toEqual([]); // no SQLITE_BUSY or lost writes
    expect(results.filter((r) => r.status === "confirmed")).toHaveLength(1);
    const positions = results.filter((r) => r.status === "waitlisted").map((r) => r.position);
    expect(positions.sort((x, y) => x! - y!)).toEqual(Array.from({ length: WORKERS * PER_WORKER - 1 }, (_, i) => i + 1));

    const snap = getEventSnapshot(db, eventId)!;
    expect(snap.confirmed).toHaveLength(4);
    expect(snap.waitlist.map((p) => p.position)).toEqual(positions);
    db.close();
  },
  30_000,
);
