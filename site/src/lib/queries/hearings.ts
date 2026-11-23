import { and, asc, count, desc, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { claims, hearingAppearances, hearings, people } from "@/db/schema";
import { claimsByIds } from "./claims";

export async function listHearings(db: Db) {
  return db.select({
    hearingId: hearings.hearingId, hearingDate: hearings.hearingDate, body: hearings.body, title: hearings.title,
    hearingType: hearings.hearingType, nWitnesses: count(hearingAppearances.id),
  }).from(hearings).leftJoin(hearingAppearances, eq(hearingAppearances.hearingId, hearings.hearingId))
    .groupBy(hearings.hearingId).orderBy(desc(hearings.hearingDate));
}

export async function getHearing(db: Db, hearingId: string) {
  const [hearing] = await db.select().from(hearings).where(eq(hearings.hearingId, hearingId));
  if (!hearing) return null;
  const appearances = await db.select({ appearance: hearingAppearances, person: people }).from(hearingAppearances)
    .innerJoin(people, eq(people.personId, hearingAppearances.personId))
    .where(eq(hearingAppearances.hearingId, hearingId)).orderBy(asc(hearingAppearances.id));
  const claimIds = appearances.length
    ? (await db.select({ id: claims.claimId }).from(claims).where(and(eq(claims.claimDate, hearing.hearingDate))))
      .map((c) => c.id)
    : [];
  const witnessIds = new Set(appearances.map((a) => a.person.personId));
  const madeThere = (await claimsByIds(db, claimIds)).filter((c) => witnessIds.has(c.personId));
  return { hearing, appearances, claims: madeThere };
}
