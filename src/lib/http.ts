import type { z } from "zod";
import { AppError } from "./errors";

const STATUS = { invalid: 400, not_found: 404, conflict: 409 } as const;

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new AppError("invalid", "invalid_json", "Request body must be valid JSON.");
  }
}

export function parseBody<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) throw new AppError("invalid", "invalid_input", result.error.issues[0].message);
  return result.data;
}

export function errorResponse(err: unknown): Response {
  if (err instanceof AppError) return json({ error: { code: err.code, message: err.message } }, STATUS[err.kind]);
  // Log only the error itself: request bodies may hold emails or cancellation codes.
  console.error("Unexpected API error:", err instanceof Error ? `${err.name}: ${err.message}` : err);
  return json({ error: { code: "internal", message: "Something went wrong. Please try again." } }, 500);
}

/** Runs a handler body and turns thrown errors into the standard error response. */
export async function respond(fn: () => Promise<Response> | Response): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    return errorResponse(e);
  }
}
