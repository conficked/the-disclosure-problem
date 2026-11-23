import { asc, count, desc, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { claims, hearingAppearances, hearings, people, xSources } from "@/db/schema";
import { listClaims, verificationMix } from "./claims";

export async function listPeople(db: Db) {
  return db.select({
    personId: people.personId, name: people.name, roles: people.roles, affiliation: people.affiliation,
    nClaims: count(claims.claimId),
  }).from(people).leftJoin(claims, eq(claims.personId, people.personId))
    .groupBy(people.personId).orderBy(desc(count(claims.claimId)), asc(people.name));
}

export async function getPerson(db: Db, personId: string) {
  const [person] = await db.select().from(people).where(eq(people.personId, personId));
  if (!person) return null;
  const [claimList, mix, appearances, posts] = await Promise.all([
    listClaims(db, { person: personId, page: 1 }),
    verificationMix(db, personId),
    db.select({ appearance: hearingAppearances, hearing: hearings }).from(hearingAppearances)
      .innerJoin(hearings, eq(hearings.hearingId, hearingAppearances.hearingId))
      .where(eq(hearingAppearances.personId, personId)).orderBy(asc(hearings.hearingDate)),
    person.xHandle
      ? db.select({ postId: xSources.postId, postUrl: xSources.postUrl, createdAt: xSources.createdAt, text: xSources.text })
        .from(xSources).where(eq(xSources.authorUsername, person.xHandle)).orderBy(desc(xSources.createdAt))
      : Promise.resolve([]),
  ]);
  return { person, claims: claimList, mix, appearances, posts };
}
