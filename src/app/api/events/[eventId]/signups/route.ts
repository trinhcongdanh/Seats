import { getDb } from "@/lib/db";
import { json, parseBody, readJson, respond } from "@/lib/http";
import { signUp } from "@/lib/signups.service";
import { parseId, signupSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ eventId: string }> };

export const POST = (req: Request, { params }: Ctx) =>
  respond(async () => {
    const id = parseId((await params).eventId);
    const input = parseBody(signupSchema, await readJson(req));
    return json(signUp(getDb(), id, input), 201);
  });
