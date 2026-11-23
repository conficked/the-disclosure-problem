import { and, asc, between, count, desc, eq, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db/client";
import {
  claimRecords,
  claims,
  documents,
  dvids,
  media,
  recordDocuments,
  recordMedia,
  records,
  summaries,
} from "@/db/schema";

export const PAGE_SIZE = 50;

export type RecordFilters = {
  tranche?: number;
  collection?: string;
  agency?: string;
  type?: string;
  year?: number;
  decade?: number;
  redacted?: boolean;
  featured?: boolean;
  hostedMedia?: boolean;
  sort?: "release" | "incident" | "title";
  page?: number;
};

const hostedMedia = sql`EXISTS (SELECT 1 FROM record_media rm JOIN media m ON m.id = rm.media_id
  WHERE rm.record_id = ${records.id} AND m.status = 'hosted')`;
// "Not yet archived" means no hosted copy and at least one missing file; embedded videos are neither.
const missingMedia = sql`EXISTS (SELECT 1 FROM record_media rm JOIN media m ON m.id = rm.media_id
  WHERE rm.record_id = ${records.id} AND m.status = 'missing')`;

function where(f: RecordFilters): SQL | undefined {
  const parts: SQL[] = [];
  if (f.tranche != null) parts.push(eq(records.releaseTranche, f.tranche));
  if (f.collection) parts.push(eq(records.collection, f.collection));
  if (f.agency) parts.push(eq(records.agency, f.agency));
  if (f.type) parts.push(eq(records.type, f.type));
  if (f.year != null) parts.push(eq(records.incidentYear, f.year));
  if (f.decade != null) parts.push(between(records.incidentYear, f.decade, f.decade + 9));
  if (f.redacted != null) parts.push(eq(records.redacted, f.redacted ? 1 : 0));
  if (f.featured != null) parts.push(eq(records.featured, f.featured ? 1 : 0));
  if (f.hostedMedia != null) parts.push(f.hostedMedia ? hostedMedia : sql`NOT ${hostedMedia} AND ${missingMedia}`);
  return parts.length ? and(...parts) : undefined;
}

const listColumns = {
  id: records.id,
  slug: records.slug,
  recordKey: records.recordKey,
  title: records.title,
  type: records.type,
  agency: records.agency,
  releaseTranche: records.releaseTranche,
  collection: records.collection,
  releaseDate: records.releaseDate,
  incidentDatePublished: records.incidentDatePublished,
  incidentDate: records.incidentDate,
  incidentYear: records.incidentYear,
  incidentDateStatus: records.incidentDateStatus,
  location: records.location,
  redacted: records.redacted,
  featured: records.featured,
};

export type RecordListItem = { [K in keyof typeof listColumns]: (typeof records.$inferSelect)[K] };

export async function listRecords(db: Db, f: RecordFilters = {}) {
  const page = Math.max(1, f.page ?? 1);
  const order =
    f.sort === "incident"
      ? [sql`${records.incidentYear} IS NULL`, asc(records.incidentYear), asc(records.title)]
      : f.sort === "title"
        ? [asc(records.title)]
        : [desc(records.releaseTranche), asc(records.title)];
  const w = where(f);
  const [rows, [{ total }]] = await Promise.all([
    db.select(listColumns).from(records).where(w).orderBy(...order).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(records).where(w),
  ]);
  return { rows: rows as RecordListItem[], total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function recordFacets(db: Db) {
  const [agencies, types, years, collections] = await Promise.all([
    db.select({ value: records.agency, n: count() }).from(records).where(isNotNull(records.agency))
      .groupBy(records.agency).orderBy(desc(count())),
    db.select({ value: records.type, n: count() }).from(records).where(isNotNull(records.type))
      .groupBy(records.type).orderBy(desc(count())),
    db.select({ value: records.incidentYear, n: count() }).from(records).where(isNotNull(records.incidentYear))
      .groupBy(records.incidentYear).orderBy(asc(records.incidentYear)),
    db.select({ value: records.collection, n: count() }).from(records).where(isNotNull(records.collection))
      .groupBy(records.collection).orderBy(asc(records.collection)),
  ]);
  return { agencies, types, years, collections };
}

export async function recordsByTranche(db: Db, tranche: number) {
  return (await db.select(listColumns).from(records).where(eq(records.releaseTranche, tranche))
    .orderBy(asc(records.type), asc(records.title))) as RecordListItem[];
}

export async function getRecord(db: Db, slug: string) {
  const [record] = await db.select().from(records).where(eq(records.slug, slug));
  if (!record) return null;

  const [mediaRows, docRows, dvidsRows, claimRows, siblings] = await Promise.all([
    db.select({ role: recordMedia.role, media }).from(recordMedia).innerJoin(media, eq(media.id, recordMedia.mediaId))
      .where(eq(recordMedia.recordId, record.id)).orderBy(asc(recordMedia.role), asc(media.id)),
    db.select({
      id: documents.id, filename: documents.filename, bytes: documents.bytes, pdfPages: documents.pdfPages,
      hasText: documents.hasText,
    }).from(recordDocuments).innerJoin(documents, eq(documents.id, recordDocuments.documentId))
      .where(eq(recordDocuments.recordPk, record.id)).orderBy(asc(documents.filename)),
    record.dvidsId ? db.select().from(dvids).where(eq(dvids.id, record.dvidsId)) : Promise.resolve([]),
    db.select({
      claimId: claims.claimId, personId: claims.personId, claimDate: claims.claimDate,
      quoteText: claims.quoteText, quoteType: claims.quoteType, verificationStatus: claims.verificationStatus,
    }).from(claimRecords).innerJoin(claims, eq(claims.claimId, claimRecords.claimId))
      .where(eq(claimRecords.recordSlug, record.slug)).orderBy(asc(claims.claimDate)),
    record.releaseTranche == null
      ? Promise.resolve([])
      : db.select({ slug: records.slug, title: records.title }).from(records)
        .where(eq(records.releaseTranche, record.releaseTranche)).orderBy(asc(records.type), asc(records.title)),
  ]);

  const docSummaries = docRows.length
    ? await db.select().from(summaries).where(and(eq(summaries.subjectType, "document"),
      inArray(summaries.subjectId, docRows.map((d) => String(d.id))), eq(summaries.status, "published")))
    : [];

  const i = siblings.findIndex((s) => s.slug === record.slug);
  return {
    record,
    media: mediaRows.map((m) => ({ ...m.media, role: m.role })),
    documents: docRows,
    dvids: dvidsRows[0] ?? null,
    claims: claimRows,
    summaries: docSummaries,
    prev: i > 0 ? siblings[i - 1] : null,
    next: i >= 0 && i < siblings.length - 1 ? siblings[i + 1] : null,
  };
}

export async function recordsBySlugs(db: Db, slugs: string[]) {
  if (!slugs.length) return [];
  return (await db.select(listColumns).from(records).where(inArray(records.slug, slugs))
    .orderBy(asc(records.title))) as RecordListItem[];
}

export async function randomRecordSlug(db: Db): Promise<string | null> {
  const [row] = await db.select({ slug: records.slug }).from(records).orderBy(sql`random()`).limit(1);
  return row?.slug ?? null;
}

export type FeatureRecord = RecordListItem & { description: string | null; thumbnailUrl: string | null; imageAlt: string | null };

// One random record that has both a preview image (war.gov thumbnail, or the DVIDS still for
// video and audio) and a description.
export async function randomFeature(db: Db) {
  const thumb = sql<string | null>`COALESCE(${records.thumbnailUrl}, ${dvids.thumbnail})`;
  const [row] = await db.select({ ...listColumns, description: records.description, thumbnailUrl: thumb, imageAlt: records.imageAlt })
    .from(records).leftJoin(dvids, eq(dvids.id, records.dvidsId))
    .where(and(isNotNull(records.description), sql`${thumb} IS NOT NULL`))
    .orderBy(sql`random()`).limit(1);
  return (row as FeatureRecord | undefined) ?? null;
}

export async function recordsPerDecade(db: Db) {
  const decade = sql<number | null>`(${records.incidentYear} / 10) * 10`;
  const rows = await db.select({ decade, n: count() }).from(records).groupBy(decade).orderBy(asc(decade));
  return {
    decades: rows.filter((r) => r.decade != null).map((r) => ({ decade: r.decade!, n: r.n })),
    undated: rows.find((r) => r.decade == null)?.n ?? 0,
  };
}
