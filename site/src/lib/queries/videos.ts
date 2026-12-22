import { and, asc, between, count, desc, eq, inArray, isNull, notInArray, or, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db/client";
import { dvids, records } from "@/db/schema";
import { cached } from "@/lib/cached";
import { KNOWN_LOCATIONS, REGIONS, regionOf, type RegionKey } from "@/lib/regions";

export const VIDEO_PAGE_SIZE = 48;
export const VIDEO_SORTS = ["release", "incident", "longest", "shortest"] as const;

export type VideoFilters = {
  kind?: "VID" | "AUD";
  collection?: string;
  agency?: string;
  tranche?: number;
  decade?: number;
  region?: RegionKey;
  sort?: (typeof VIDEO_SORTS)[number];
  page?: number;
};

const playable = sql`EXISTS (SELECT 1 FROM record_media rm JOIN media m ON m.id = rm.media_id
  WHERE rm.record_id = ${records.id} AND m.kind IN ('video', 'audio_video') AND m.status IN ('hosted', 'external'))`;

function where(f: VideoFilters): SQL {
  const parts: SQL[] = [playable];
  if (f.kind) parts.push(eq(records.type, f.kind));
  if (f.agency) parts.push(eq(records.agency, f.agency));
  if (f.tranche != null) parts.push(eq(records.releaseTranche, f.tranche));
  if (f.collection) parts.push(eq(records.collection, f.collection));
  if (f.decade != null) parts.push(between(records.incidentYear, f.decade, f.decade + 9));
  if (f.region === "other") parts.push(or(isNull(records.location), notInArray(records.location, KNOWN_LOCATIONS))!);
  else if (f.region) parts.push(inArray(records.location, [...REGIONS.find((r) => r.key === f.region)!.locations]));
  return and(...parts)!;
}

// A column of the record's primary hosted media row; used where DVIDS has no metadata.
export function primaryMedia(column: "duration_s" | "path") {
  return sql.raw(`(SELECT m.${column} FROM record_media rm JOIN media m ON m.id = rm.media_id
    WHERE rm.record_id = records.id AND rm.role = 'primary' AND m.status = 'hosted' ORDER BY m.id LIMIT 1)`);
}

const columns = {
  slug: records.slug,
  recordKey: records.recordKey,
  title: records.title,
  videoTitle: records.videoTitle,
  type: records.type,
  agency: records.agency,
  releaseTranche: records.releaseTranche,
  collection: records.collection,
  incidentDate: records.incidentDate,
  incidentDatePublished: records.incidentDatePublished,
  incidentYear: records.incidentYear,
  incidentDateStatus: records.incidentDateStatus,
  location: records.location,
  redacted: records.redacted,
  thumbnail: sql<string | null>`COALESCE(${dvids.thumbnail}, ${records.thumbnailUrl})`,
  duration: sql<number | null>`COALESCE(${dvids.duration}, ${primaryMedia("duration_s")})`,
  mediaPath: sql<string | null>`${primaryMedia("path")}`,
};


export async function listVideos(db: Db, f: VideoFilters = {}) {
  const page = Math.max(1, f.page ?? 1);
  const order =
    f.sort === "incident" ? [sql`${records.incidentYear} IS NULL`, asc(records.incidentYear), asc(records.title)]
    : f.sort === "longest" ? [sql`${columns.duration} IS NULL`, desc(columns.duration)]
    : f.sort === "shortest" ? [sql`${columns.duration} IS NULL`, asc(columns.duration)]
    : [desc(records.releaseTranche), asc(records.title)];
  const w = where(f);
  const [rows, [{ total }]] = await Promise.all([
    db.select(columns).from(records).leftJoin(dvids, eq(dvids.id, records.dvidsId)).where(w)
      .orderBy(...order).limit(VIDEO_PAGE_SIZE).offset((page - 1) * VIDEO_PAGE_SIZE),
    db.select({ total: count() }).from(records).where(w),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / VIDEO_PAGE_SIZE)) };
}

export type VideoItem = Awaited<ReturnType<typeof listVideos>>["rows"][number];

// Counts over the whole video set, not the current filter, to match the records page.
export async function videoFacets(db: Db) {
  const rows = await cached("videos:facets", () =>
    db.select({
      type: records.type, agency: records.agency, tranche: records.releaseTranche, collection: records.collection,
      year: records.incidentYear, location: records.location,
    }).from(records).where(playable),
  );
  const tally = <K extends string | number>(keys: (K | null)[]) => {
    const m = new Map<K, number>();
    for (const k of keys) if (k != null) m.set(k, (m.get(k) ?? 0) + 1);
    return m;
  };
  return {
    total: rows.length,
    kinds: tally(rows.map((r) => r.type)),
    agencies: tally(rows.map((r) => r.agency)),
    tranches: tally(rows.map((r) => r.tranche)),
    collections: tally(rows.map((r) => r.collection)),
    decades: tally(rows.map((r) => (r.year == null ? null : Math.floor(r.year / 10) * 10))),
    regions: tally(rows.map((r) => regionOf(r.location))),
    undated: rows.filter((r) => r.year == null).length,
  };
}
