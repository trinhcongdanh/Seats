import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "@/lib/db";

export const tempDbPath = () => join(mkdtempSync(join(tmpdir(), "seats-")), "test.db");
export const tempDb = () => openDb(tempDbPath());
