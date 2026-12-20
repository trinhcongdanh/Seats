import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { createEvent, listEvents } from "@/lib/events.service";
import { json, parseBody, readJson, respond } from "@/lib/http";
import { createEventSchema } from "@/lib/validation";

export const GET = () =>
  respond(async () => {
    await connection(); // sync SQLite reads must not be prerendered
    return json(listEvents(getDb()));
  });

export const POST = (req: Request) =>
  respond(async () => {
    const input = parseBody(createEventSchema, await readJson(req));
    return json(createEvent(getDb(), input), 201);
  });
