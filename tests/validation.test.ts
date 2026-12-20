import { expect, test } from "vitest";
import { AppError } from "@/lib/errors";
import { createEventSchema, fieldErrors, parseId } from "@/lib/validation";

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

test("startsAt with a non-UTC offset is normalized to UTC ISO", () => {
  const r = createEventSchema.parse({ title: "X", startsAt: "2026-12-25T01:00:00+07:00", capacity: 1 });
  expect(r.startsAt).toBe("2026-12-24T18:00:00.000Z");
});

test("parseId rejects ids that are not positive safe integers", () => {
  const code = (raw: string) => {
    try {
      parseId(raw);
      return "accepted";
    } catch (e) {
      return e instanceof AppError ? e.code : "other";
    }
  };
  expect(code(String(Number.MAX_SAFE_INTEGER))).toBe("accepted");
  expect(code("9007199254740992")).toBe("invalid_id"); // MAX_SAFE_INTEGER + 1
  expect(code("99999999999999999999")).toBe("invalid_id");
  for (const bad of ["0", "-1", "1.5", "01", "1e3", " 1", "abc"]) expect(code(bad)).toBe("invalid_id");
});
