import { asc, count, countDistinct, desc, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { claimRecords, claims, hearingAppearances, hearings, people, records, xSources } from "@/db/schema";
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
  const [claimList, mix, appearances, posts, cited] = await Promise.all([
    listClaims(db, { person: personId, page: 1 }),
    verificationMix(db, personId),
    db.select({ appearance: hearingAppearances, hearing: hearings }).from(hearingAppearances)
      .innerJoin(hearings, eq(hearings.hearingId, hearingAppearances.hearingId))
      .where(eq(hearingAppearances.personId, personId)).orderBy(asc(hearings.hearingDate)),
    person.xHandle
      ? db.select({ postId: xSources.postId, postUrl: xSources.postUrl, createdAt: xSources.createdAt, text: xSources.text })
        .from(xSources).where(eq(xSources.authorUsername, person.xHandle)).orderBy(desc(xSources.createdAt))
      : Promise.resolve([]),
    // Records on file that this person's claims cite, most-cited first.
    db.select({ slug: records.slug, title: records.title, releaseDate: records.releaseDate, n: countDistinct(claimRecords.claimId) })
      .from(claimRecords).innerJoin(claims, eq(claims.claimId, claimRecords.claimId))
      .innerJoin(records, eq(records.slug, claimRecords.recordSlug))
      .where(eq(claims.personId, personId)).groupBy(records.slug)
      .orderBy(desc(countDistinct(claimRecords.claimId)), asc(records.title)),
  ]);
  return { person, claims: claimList, mix, appearances, posts, cited };
}
