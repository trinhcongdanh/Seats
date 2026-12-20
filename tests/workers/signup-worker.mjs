// Child process for tests/concurrency.test.ts: runs the real signUp() on its own SQLite connection.
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const [dbPath, eventId, worker, count] = process.argv.slice(2);
const jiti = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } });
const { openDb } = await jiti.import("@/lib/db");
const { signUp } = await jiti.import("@/lib/signups.service");

const db = openDb(dbPath);
process.once("message", () => {
  const results = [];
  for (let k = 0; k < Number(count); k++) {
    try {
      const r = signUp(db, Number(eventId), { name: `W${worker}-${k}`, email: `w${worker}-${k}@example.test` });
      results.push({ status: r.status, position: r.position });
    } catch (e) {
      results.push({ error: e?.code ?? String(e) });
    }
  }
  db.close();
  process.send(results, () => process.exit(0));
});
process.send("ready");
