import { expect, test } from "vitest";
import { codesToKeep } from "@/lib/savedCodes";

test("keeps a code newer than a stale snapshot (signup made in another tab)", () => {
  // Snapshot (from client cache) shows ids 3 and 5; #42 was created after it.
  expect(codesToKeep({ "3": "a", "42": "b" }, [3, 5])).toEqual({ "3": "a", "42": "b" });
});

test("drops codes for ids the snapshot proves were cancelled", () => {
  // #4 is older than the newest active id and missing, so it was cancelled (cancellation is permanent).
  expect(codesToKeep({ "4": "x", "5": "y" }, [5, 6])).toEqual({ "5": "y" });
});

test("an empty snapshot prunes nothing", () => {
  expect(codesToKeep({ "7": "z" }, [])).toEqual({ "7": "z" });
});
