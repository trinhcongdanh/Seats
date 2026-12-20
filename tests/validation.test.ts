import { expect, test } from "vitest";
import { createEventSchema, fieldErrors } from "@/lib/validation";

test("fieldErrors maps each invalid field to its message for inline errors", () => {
  const r = createEventSchema.safeParse({ title: "", startsAt: "2030-01-01T18:00:00.000Z", capacity: 0.5 });
  expect(r.success).toBe(false);
  if (!r.success) {
    expect(fieldErrors(r.error)).toEqual({
      title: "Title is required.",
      capacity: "Capacity must be a whole number.",
    });
  }
});
