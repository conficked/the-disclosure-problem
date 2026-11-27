import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export function getDb() {
  return drizzle(env.DB, { schema });
}

// The Blue Book scan text, kept in its own database (see scripts/prepare_bluebook_text.py).
export function getBlueBookDb() {
  return drizzle(env.BB, { schema });
}

export type Db = ReturnType<typeof getDb>;
