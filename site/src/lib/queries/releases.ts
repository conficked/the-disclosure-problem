import { desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { releases, siteMeta } from "@/db/schema";

export type Release = typeof releases.$inferSelect & {
  types: Record<string, number>;
  agencies: Record<string, number>;
};

function parse(r: typeof releases.$inferSelect): Release {
  return { ...r, types: JSON.parse(r.typeCounts), agencies: JSON.parse(r.agencyCounts) };
}

export async function listReleases(db: Db): Promise<Release[]> {
  const rows = await db.select().from(releases).orderBy(desc(releases.tranche));
  return rows.map(parse);
}

export async function getRelease(db: Db, tranche: number): Promise<Release | null> {
  const [row] = await db.select().from(releases).where(eq(releases.tranche, tranche));
  return row ? parse(row) : null;
}

export async function getSiteMeta(db: Db): Promise<Record<string, string>> {
  const rows = await db.select().from(siteMeta);
  return Object.fromEntries(rows.map((r) => [r.key, r.value ?? ""]));
}

export async function mediaProvenance(db: Db) {
  return db.all<{ sourceKind: string | null; n: number; bytes: number }>(
    sql`SELECT source_kind AS sourceKind, count(*) AS n, coalesce(sum(bytes), 0) AS bytes FROM media GROUP BY source_kind ORDER BY n DESC`,
  );
}
