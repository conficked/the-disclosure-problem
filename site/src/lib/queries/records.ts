import { and, asc, between, count, desc, eq, inArray, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db/client";
import {
  claimRecords,
  claims,
  documents,
  dvids,
  media,
  mediaPages,
  recordLinks,
  recordDocuments,
  recordMedia,
  records,
  siteMeta,
  summaries,
} from "@/db/schema";

// Build-time aggregates stored in site_meta (see prepare_site_data.py), one indexed row per read.
export async function metaJson<T>(db: Db, key: string): Promise<T> {
  const [row] = await db.select({ value: siteMeta.value }).from(siteMeta).where(eq(siteMeta.key, key));
  if (!row?.value) throw new Error(`site_meta.${key} is missing; rebuild the data`);
  return JSON.parse(row.value) as T;
}

// The record count changes only when the data is rebuilt and redeployed, so one read per isolate is enough.
let recordTotal: number | undefined;
export async function totalRecords(db: Db): Promise<number | null> {
  if (recordTotal === undefined) recordTotal = Number(await metaJson<number>(db, "record_count").catch(() => NaN));
  return Number.isFinite(recordTotal) ? recordTotal : (recordTotal = undefined, null);
}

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
  if (f.agency) parts.push(sql`lower(${records.agency}) = lower(${f.agency})`);
  if (f.type) parts.push(eq(records.type, f.type));
  if (f.year != null) parts.push(eq(records.incidentYear, f.year));
  // decade 0 stands for "undated": no record's incident falls in the years 0–9.
  if (f.decade === 0) parts.push(isNull(records.incidentYear));
  else if (f.decade != null) parts.push(between(records.incidentYear, f.decade, f.decade + 9));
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

type Facet<T> = { value: T | null; n: number }[];

export async function recordFacets(db: Db) {
  return metaJson<{ agencies: Facet<string>; types: Facet<string>; years: Facet<number>; collections: Facet<string> }>(db, "record_facets");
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

  const [docSummaries, pageRows, linkRows] = await Promise.all([
    docRows.length
      ? db.select().from(summaries).where(and(eq(summaries.subjectType, "document"),
        inArray(summaries.subjectId, docRows.map((d) => String(d.id))), eq(summaries.status, "published")))
      : Promise.resolve([]),
    (record.collection === "usaf-bluebook" || record.collection === "archives-nz") && mediaRows.length
      ? db.select().from(mediaPages).where(inArray(mediaPages.mediaId, mediaRows.map((m) => m.media.id)))
        .orderBy(asc(mediaPages.mediaId), asc(mediaPages.page))
      : Promise.resolve([]),
    db.select({ slug: records.slug, title: records.title, collection: records.collection, relation: recordLinks.relation, assessment: recordLinks.assessment })
      .from(recordLinks).innerJoin(records, eq(records.slug, recordLinks.toSlug))
      .where(eq(recordLinks.fromSlug, record.slug)).orderBy(asc(records.title)),
  ]);

  const i = siblings.findIndex((s) => s.slug === record.slug);
  return {
    record,
    media: mediaRows.map((m) => ({ ...m.media, role: m.role })),
    documents: docRows,
    dvids: dvidsRows[0] ?? null,
    claims: claimRows,
    summaries: docSummaries,
    pages: pageRows,
    related: linkRows,
    prev: i > 0 ? siblings[i - 1] : null,
    next: i >= 0 && i < siblings.length - 1 ? siblings[i + 1] : null,
  };
}

export async function recordsBySlugs(db: Db, slugs: string[]) {
  if (!slugs.length) return [];
  return (await db.select(listColumns).from(records).where(inArray(records.slug, slugs))
    .orderBy(asc(records.title))) as RecordListItem[];
}

const RANDOM_VIDEO_SHARE = 0.4;

// Only records with a file or embed here; catalogue-only ones (UK, Canada) are just a link out.
// Some picks go straight to a video; the rest draw a collection first, each equally likely, so
// Blue Book's 10k case files don't crowd out the rest.
export async function randomRecordSlug(db: Db): Promise<string | null> {
  const viewable = sql`EXISTS (SELECT 1 FROM ${recordMedia} JOIN ${media} ON ${media.id} = ${recordMedia.mediaId}
    WHERE ${recordMedia.recordId} = ${records.id} AND ${media.status} IN ('hosted', 'external'))`;
  if (Math.random() < RANDOM_VIDEO_SHARE) {
    const video = sql`EXISTS (SELECT 1 FROM ${recordMedia} JOIN ${media} ON ${media.id} = ${recordMedia.mediaId}
      WHERE ${recordMedia.recordId} = ${records.id} AND ${media.status} IN ('hosted', 'external')
      AND ${media.kind} IN ('video', 'audio_video'))`;
    const [row] = await db.select({ slug: records.slug }).from(records).where(video).orderBy(sql`random()`).limit(1);
    if (row) return row.slug;
  }
  const groups = await db.selectDistinct({ collection: records.collection }).from(records).where(viewable);
  if (!groups.length) return null;
  const { collection } = groups[Math.floor(Math.random() * groups.length)];
  const inGroup = collection == null ? isNull(records.collection) : eq(records.collection, collection);
  const [row] = await db.select({ slug: records.slug }).from(records).where(and(viewable, inGroup))
    .orderBy(sql`random()`).limit(1);
  return row?.slug ?? null;
}

export type FeatureRecord = RecordListItem & { description: string | null; thumbnailUrl: string | null; imageAlt: string | null };

// One random record with a preview image and a description, chosen from ids listed at build time
// so a visit reads one record by id instead of shuffling the table.
export async function randomFeature(db: Db) {
  const ids = await metaJson<number[]>(db, "feature_ids");
  if (!ids.length) return null;
  const id = ids[Math.floor(Math.random() * ids.length)];
  const thumb = sql<string | null>`COALESCE(${records.thumbnailUrl}, ${dvids.thumbnail})`;
  const [row] = await db.select({ ...listColumns, description: records.description, thumbnailUrl: thumb, imageAlt: records.imageAlt })
    .from(records).leftJoin(dvids, eq(dvids.id, records.dvidsId)).where(eq(records.id, id));
  return (row as FeatureRecord | undefined) ?? null;
}

export async function recordsPerDecade(db: Db) {
  return metaJson<{ decades: { decade: number; n: number }[]; undated: number }>(db, "records_per_decade");
}
