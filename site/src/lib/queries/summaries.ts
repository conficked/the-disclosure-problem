import { and, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { summaries } from "@/db/schema";

export type Summary = typeof summaries.$inferSelect;

export async function getSummary(db: Db, subjectType: string, subjectId: string): Promise<Summary | null> {
  const [row] = await db.select().from(summaries).where(and(eq(summaries.subjectType, subjectType),
    eq(summaries.subjectId, subjectId), eq(summaries.status, "published")));
  return row ?? null;
}
