import { and, asc, count, desc, eq, inArray, like, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db/client";
import { claimEvidence, claimRecords, claims, claimStats, hearingAppearances, hearings, media, officialFindings, people, recordMedia, records } from "@/db/schema";
import type { Verdict } from "@/lib/config";
import { recordsBySlugs } from "./records";

export const CLAIMS_PAGE_SIZE = 50;

export type ClaimFilters = {
  status?: Verdict;
  person?: string;
  venue?: string;
  claimType?: string;
  year?: string;
  evidenceState?: "none" | "contextual_only" | "has_evidence";
  page?: number;
};

function where(f: ClaimFilters): SQL | undefined {
  const parts: SQL[] = [];
  if (f.status) parts.push(eq(claims.verificationStatus, f.status));
  if (f.person) parts.push(eq(claims.personId, f.person));
  if (f.venue) parts.push(eq(claims.venue, f.venue));
  if (f.claimType) parts.push(sql`(',' || ${claims.claimType} || ',') LIKE ${`%,${f.claimType},%`}`);
  if (f.year) parts.push(like(claims.claimDate, `${f.year}%`));
  if (f.evidenceState) parts.push(eq(claimStats.evidenceState, f.evidenceState));
  return parts.length ? and(...parts) : undefined;
}

const listColumns = {
  claimId: claims.claimId,
  personId: claims.personId,
  personName: people.name,
  claimDate: claims.claimDate,
  venue: claims.venue,
  quoteText: claims.quoteText,
  quoteType: claims.quoteType,
  claimType: claims.claimType,
  verificationStatus: claims.verificationStatus,
  evidenceState: claimStats.evidenceState,
  nTotal: claimStats.nTotal,
  statusBasisGap: claimStats.statusBasisGap,
};

export async function listClaims(db: Db, f: ClaimFilters = {}) {
  const page = Math.max(1, f.page ?? 1);
  const w = where(f);
  const base = () => db.select(listColumns).from(claims)
    .innerJoin(people, eq(people.personId, claims.personId))
    .innerJoin(claimStats, eq(claimStats.claimId, claims.claimId));
  const [rows, [{ total }]] = await Promise.all([
    base().where(w).orderBy(sql`${claims.claimDate} IS NULL`, desc(claims.claimDate), asc(claims.claimId))
      .limit(CLAIMS_PAGE_SIZE).offset((page - 1) * CLAIMS_PAGE_SIZE),
    db.select({ total: count() }).from(claims).innerJoin(claimStats, eq(claimStats.claimId, claims.claimId)).where(w),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / CLAIMS_PAGE_SIZE)) };
}

export async function verificationMix(db: Db, personId?: string) {
  return db.select({ status: claims.verificationStatus, n: count() }).from(claims)
    .where(personId ? eq(claims.personId, personId) : undefined)
    .groupBy(claims.verificationStatus).orderBy(desc(count()));
}

export async function evidenceMix(db: Db) {
  return db.select({ state: claimStats.evidenceState, n: count() }).from(claimStats)
    .groupBy(claimStats.evidenceState).orderBy(desc(count()));
}

export async function claimFacets(db: Db) {
  const [persons, venues, types, years] = await Promise.all([
    db.select({ value: people.personId, label: people.name, n: count() }).from(claims)
      .innerJoin(people, eq(people.personId, claims.personId)).groupBy(people.personId).orderBy(asc(people.name)),
    db.select({ value: claims.venue, n: count() }).from(claims).groupBy(claims.venue).orderBy(desc(count())),
    db.select({ claimType: claims.claimType }).from(claims),
    db.select({ value: sql<string>`substr(${claims.claimDate}, 1, 4)`, n: count() }).from(claims)
      .where(sql`${claims.claimDate} IS NOT NULL`).groupBy(sql`substr(${claims.claimDate}, 1, 4)`)
      .orderBy(sql`substr(${claims.claimDate}, 1, 4)`),
  ]);
  const typeCounts = new Map<string, number>();
  for (const { claimType } of types) {
    for (const t of (claimType ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
      typeCounts.set(t, (typeCounts.get(t) ?? 0) + 1);
    }
  }
  const claimTypes = [...typeCounts].map(([value, n]) => ({ value, n })).sort((a, b) => b.n - a.n);
  return { persons, venues, claimTypes, years };
}

export async function recentClaims(db: Db, limit = 10) {
  return db.select(listColumns).from(claims)
    .innerJoin(people, eq(people.personId, claims.personId))
    .innerJoin(claimStats, eq(claimStats.claimId, claims.claimId))
    .orderBy(sql`${claims.ingestedAt} IS NULL`, desc(claims.ingestedAt), desc(claims.claimDate)).limit(limit);
}

export const RELATIONSHIPS = ["supports", "contradicts", "official_finding", "contextual"] as const;

export function extractPageRef(notes: string | null | undefined): number | null {
  if (!notes) return null;
  const m = /\b(?:p\.?\s*|page\s+)(\d{1,4})\b/i.exec(notes);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

export async function getClaim(db: Db, claimId: string) {
  const [row] = await db.select({ claim: claims, person: people, stats: claimStats }).from(claims)
    .innerJoin(people, eq(people.personId, claims.personId))
    .innerJoin(claimStats, eq(claimStats.claimId, claims.claimId))
    .where(eq(claims.claimId, claimId));
  if (!row) return null;

  const [evidence, recordLinks, findings, appearances, mediaMatches, recordMatches] = await Promise.all([
    db.select().from(claimEvidence).where(eq(claimEvidence.claimId, claimId))
      .orderBy(asc(claimEvidence.relationship), asc(claimEvidence.sourceDate)),
    db.select({ slug: claimRecords.recordSlug }).from(claimRecords).where(eq(claimRecords.claimId, claimId)),
    db.select({ findingId: officialFindings.findingId, title: officialFindings.title, sourceUrl: officialFindings.sourceUrl })
      .from(officialFindings)
      .where(sql`${officialFindings.sourceUrl} IN (SELECT source_url FROM claim_evidence WHERE claim_id = ${claimId})`),
    row.claim.venue === "congressional_testimony" || row.claim.venue === "hearing_qa"
      ? db.select({ appearance: hearingAppearances, hearing: hearings }).from(hearingAppearances)
        .innerJoin(hearings, eq(hearings.hearingId, hearingAppearances.hearingId))
        .where(and(eq(hearingAppearances.personId, row.claim.personId),
          row.claim.claimDate ? eq(hearings.hearingDate, row.claim.claimDate) : undefined))
      : Promise.resolve([]),
    db.select({ sourceUrl: media.officialUrl, slug: records.slug, title: records.title })
      .from(media)
      .innerJoin(recordMedia, eq(recordMedia.mediaId, media.id))
      .innerJoin(records, eq(records.id, recordMedia.recordId))
      .where(and(eq(media.status, "hosted"), sql`${media.officialUrl} IN (SELECT source_url FROM claim_evidence WHERE claim_id = ${claimId})`)),
    db.select({ sourceUrl: records.officialUrl, slug: records.slug, title: records.title })
      .from(records)
      .where(sql`${records.officialUrl} IN (SELECT source_url FROM claim_evidence WHERE claim_id = ${claimId})`),
  ]);

  const findingByUrl = new Map(findings.map((f) => [f.sourceUrl, f]));
  const archiveByUrl = new Map<string, { slug: string; title: string }>();
  for (const r of recordMatches) {
    if (r.sourceUrl) archiveByUrl.set(r.sourceUrl, { slug: r.slug, title: r.title });
  }
  for (const m of mediaMatches) {
    if (m.sourceUrl) archiveByUrl.set(m.sourceUrl, { slug: m.slug, title: m.title });
  }

  const grouped = Object.fromEntries(RELATIONSHIPS.map((r) => [r, [] as (typeof evidence[number] & {
    finding: (typeof findings)[number] | null;
    archivedRecord: { slug: string; title: string; page: number | null } | null;
  })[]]));
  for (const e of evidence) {
    const hit = archiveByUrl.get(e.sourceUrl) ?? null;
    const archivedRecord = hit ? { ...hit, page: extractPageRef(e.notes) } : null;
    (grouped[e.relationship] ??= []).push({ ...e, finding: findingByUrl.get(e.sourceUrl) ?? null, archivedRecord });
  }

  return {
    ...row,
    evidence: grouped,
    records: await recordsBySlugs(db, recordLinks.map((r) => r.slug)),
    appearances,
  };
}

export async function claimsByIds(db: Db, ids: string[]) {
  if (!ids.length) return [];
  return db.select(listColumns).from(claims)
    .innerJoin(people, eq(people.personId, claims.personId))
    .innerJoin(claimStats, eq(claimStats.claimId, claims.claimId))
    .where(inArray(claims.claimId, ids)).orderBy(asc(claims.claimDate));
}

export async function randomClaimId(db: Db): Promise<string | null> {
  const [row] = await db.select({ id: claims.claimId }).from(claims).orderBy(sql`random()`).limit(1);
  return row?.id ?? null;
}

export type ClaimListItem = Awaited<ReturnType<typeof listClaims>>["rows"][number];

export type VerdictCounts = Record<Verdict, number>;
export type ScoreRow = { personId: string; name: string; total: number; counts: VerdictCounts };

const emptyCounts = (): VerdictCounts => ({ corroborated: 0, contradicted: 0, unverified: 0, unfalsifiable: 0 });

// Verdict counts for all claims, and per person for the `top` people with the most claims.
export async function claimScoreboard(db: Db, top = 8) {
  const rows = await db.select({ personId: claims.personId, name: people.name, status: claims.verificationStatus, n: count() })
    .from(claims).innerJoin(people, eq(people.personId, claims.personId))
    .groupBy(claims.personId, people.name, claims.verificationStatus);
  const overall = emptyCounts();
  const byPerson = new Map<string, ScoreRow>();
  for (const r of rows) {
    const status = r.status as Verdict;
    overall[status] += r.n;
    const p = byPerson.get(r.personId) ?? { personId: r.personId, name: r.name, total: 0, counts: emptyCounts() };
    p.counts[status] += r.n;
    p.total += r.n;
    byPerson.set(r.personId, p);
  }
  const ranked = [...byPerson.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  return {
    overall,
    total: Object.values(overall).reduce((s, n) => s + n, 0),
    top: ranked.slice(0, top),
    peopleCount: ranked.length,
  };
}
