import type { Db } from "./db";
import { createEvent } from "./events.service";
import { signUp } from "./signups.service";

const daysFromNow = (days: number) => {
  const d = new Date(Date.now() + days * 86_400_000);
  d.setHours(18, 0, 0, 0); // 6 PM in the server's local time
  return d.toISOString();
};

/** Demo data for a fresh database. Events can't be deleted, so this only runs once. */
export function seedIfEmpty(db: Db): void {
  db.transaction(() => {
    if (db.prepare("SELECT COUNT(*) FROM events").pluck().get() !== 0) return;
    createEvent(db, { title: "Hands-on Pottery Workshop", startsAt: daysFromNow(7), capacity: 2 });
    const full = createEvent(db, { title: "Founders Breakfast: Fundraising Q&A", startsAt: daysFromNow(14), capacity: 2 });
    // Fictional attendees; their codes are discarded, so they can't be cancelled from the UI.
    for (const name of ["Ada Lovelace", "Grace Hopper", "Alan Turing"]) {
      signUp(db, full.id, { name, email: `${name.split(" ")[0].toLowerCase()}@example.com` });
    }
  }).immediate();
}
