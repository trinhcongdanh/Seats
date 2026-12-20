import { getDb } from "@/lib/db";
import { json, parseBody, readJson, respond } from "@/lib/http";
import { cancelSignup } from "@/lib/signups.service";
import { cancelSchema, parseId } from "@/lib/validation";

type Ctx = { params: Promise<{ eventId: string }> };

export const POST = (req: Request, { params }: Ctx) =>
    respond(async () => {
        const id = parseId((await params).eventId);
        const { cancellationCode } = parseBody(cancelSchema, await readJson(req));
        return json(cancelSignup(getDb(), id, cancellationCode));
    });
