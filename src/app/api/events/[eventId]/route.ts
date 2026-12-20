import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getEventSnapshot } from "@/lib/events.service";
import { json, respond } from "@/lib/http";
import { parseId } from "@/lib/validation";

type Ctx = { params: Promise<{ eventId: string }> };

export const GET = (_req: Request, { params }: Ctx) =>
  respond(async () => {
    const id = parseId((await params).eventId);
    await connection(); // sync SQLite reads must not be prerendered
    const snapshot = getEventSnapshot(getDb(), id);
    if (!snapshot) throw new AppError("not_found", "event_not_found", "Event not found.");
    return json(snapshot);
  });
