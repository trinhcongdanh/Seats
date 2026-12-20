import { z } from "zod";
import { AppError } from "./errors";

export const createEventSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(120, "Title must be at most 120 characters."),
  startsAt: z.iso
    .datetime({ offset: true, error: "Date and time must be a valid ISO timestamp." })
    .transform((s) => new Date(s).toISOString()), // store UTC so string ORDER BY is chronological
  capacity: z
    .number({ error: "Capacity must be a number." })
    .int("Capacity must be a whole number.")
    .min(1, "Capacity must be at least 1.")
    .max(10_000, "Capacity must be at most 10,000."),
});

export const signupSchema = z.object({
  name: z.string({ error: "Name is required." }).trim().min(1, "Name is required.").max(80, "Name must be at most 80 characters."),
  email: z
    .string({ error: "Email is required." })
    .trim()
    .max(254, "Email must be at most 254 characters.")
    .pipe(z.email("Enter a valid email address.")),
});

export const cancelSchema = z.object({
  cancellationCode: z.string({ error: "Cancellation code is required." }).trim().min(1, "Cancellation code is required.").max(100),
});

export function parseId(raw: string): number {
  const id = Number(raw);
  if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(id)) throw new AppError("invalid", "invalid_id", "Invalid event id.");
  return id;
}

/** First error message per top-level field, for inline form errors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
