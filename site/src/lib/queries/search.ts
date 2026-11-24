import { inArray, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { dvids, records } from "@/db/schema";
import { primaryMedia } from "./videos";

export const SEARCH_KINDS = ["record", "video", "document", "claim", "finding", "person", "hearing"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];
type IndexKind = Exclude<SearchKind, "video">;

export type SearchHit = {
  kind: IndexKind;
  ref: string;
  title: string;
  snippet: string;
  recordType?: string | null;
  thumbnail?: string | null;
  duration?: number | null;
  mediaPath?: string | null;
  recordTitle?: string | null;
};

const PLAYABLE = ["VID", "AUD"];

// Every user token becomes a quoted FTS5 string, so operators and column filters in input are inert.
// A trailing * on a token is kept as a prefix query. Short all-letter phrases also match their
// run-together form, so "go fast" and "go-fast" find "GoFast".
export function toFtsQuery(input: string): string | null {
  const cores: string[] = [];
  const tokens = input
    .normalize("NFKC")
    .split(/\s+/)
    .map((t) => {
      const prefix = /\*$/.test(t);
      const core = t.replace(/["*]/g, "").replace(/^[-+^:()]+|[:()]+$/g, "");
      if (core) cores.push(prefix ? "*" : core);
      return core ? `"${core}"${prefix ? "*" : ""}` : "";
    })
    .filter(Boolean)
    .slice(0, 12);
  if (!tokens.length) return null;
  const pieces = cores.flatMap((c) => c.split("-"));
  const joined = pieces.join("");
  if (pieces.length >= 2 && pieces.length <= 3 && /^\p{L}+$/u.test(joined) && joined.length <= 16) {
    return `(${tokens.join(" ")}) OR "${joined}"`;
  }
  return tokens.join(" ");
}

export function hrefFor(kind: IndexKind, ref: string): string {
  switch (kind) {
    case "record":
    case "document":
      return `/records/${ref}`;
    case "claim":
      return `/claims/${ref}`;
    case "finding":
      return `/findings/${ref}`;
    case "person":
      return `/people/${ref}`;
    case "hearing":
      return `/hearings/${ref}`;
  }
}

const playableRefs = sql`(SELECT slug FROM records WHERE type IN ('VID', 'AUD'))`;

export async function search(db: Db, input: string, kind?: SearchKind, limit = 50) {
  const q = toFtsQuery(input);
  if (!q) return { hits: [] as SearchHit[], textHits: [] as SearchHit[], counts: {} as Record<string, number> };
  const kindFilter =
    kind === "video" ? sql`AND kind = 'record' AND ref IN ${playableRefs}`
    : kind ? sql`AND kind = ${kind}`
    : sql``;
  // Title matches outrank body matches, so on an unfiltered search the documents' own text gets its
  // own short list: the best chunk from each of the top few records.
  const textQuery = kind ? Promise.resolve([] as SearchHit[]) : db.all<SearchHit>(sql`SELECT kind, ref, title,
      snippet(search_fts, 3, '‹', '›', '…', 16) AS snippet
      FROM search_fts WHERE search_fts MATCH ${q} AND kind = 'document' ORDER BY bm25(search_fts, 0, 0, 0, 1) LIMIT 40`);
  const [hits, counts, [{ n: videos }], textAll] = await Promise.all([
    db.all<SearchHit>(sql`SELECT kind, ref, title, snippet(search_fts, 3, '‹', '›', '…', 12) AS snippet
      FROM search_fts WHERE search_fts MATCH ${q} ${kindFilter} ORDER BY bm25(search_fts, 0, 0, 4, 1) LIMIT ${limit}`),
    db.all<{ kind: string; n: number }>(sql`SELECT kind, count(*) AS n FROM search_fts WHERE search_fts MATCH ${q} GROUP BY kind`),
    db.all<{ n: number }>(sql`SELECT count(*) AS n FROM search_fts WHERE search_fts MATCH ${q} AND kind = 'record' AND ref IN ${playableRefs}`),
    textQuery,
  ]);
  const seen = new Set<string>();
  const textHits = textAll.filter((h) => !seen.has(h.ref) && seen.add(h.ref)).slice(0, 5);

  const slugs = [...new Set([...hits, ...textHits].filter((h) => h.kind === "record" || h.kind === "document").map((h) => h.ref))];
  if (slugs.length) {
    const meta = await db.select({
      slug: records.slug, type: records.type, title: records.title, thumbnail: sql<string | null>`COALESCE(${dvids.thumbnail}, ${records.thumbnailUrl})`,
      duration: sql<number | null>`COALESCE(${dvids.duration}, ${primaryMedia("duration_s")})`,
      mediaPath: sql<string | null>`${primaryMedia("path")}`,
    }).from(records).leftJoin(dvids, sql`${dvids.id} = ${records.dvidsId}`).where(inArray(records.slug, slugs));
    const bySlug = new Map(meta.map((m) => [m.slug, m]));
    for (const h of textHits) h.recordTitle = bySlug.get(h.ref)?.title ?? null;
    for (const h of hits) {
      const m = bySlug.get(h.ref);
      if (!m) continue;
      h.recordType = m.type;
      if (h.kind === "record" && m.type && PLAYABLE.includes(m.type)) {
        h.thumbnail = m.thumbnail;
        h.duration = m.duration;
        h.mediaPath = m.thumbnail ? null : m.mediaPath;
      }
    }
  }
  return { hits, textHits, counts: { ...Object.fromEntries(counts.map((c) => [c.kind, c.n])), video: videos } };
}
