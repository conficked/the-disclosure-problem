import { inArray, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db/client";
import { records } from "@/db/schema";
import { primaryMedia } from "./videos";

export const SEARCH_KINDS = ["record", "video", "document", "scan", "claim", "finding", "person", "hearing"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];
type IndexKind = Exclude<SearchKind, "video" | "scan">;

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

// The Chilean, Argentine, Spanish, Italian, Danish and Brazilian files are searched in their own languages, so
// an English term also matches its usual equivalents there. Each alternative is a quoted string, optionally a
// prefix (trailing *), matched without accents; the English word itself is always kept.
const ALSO: Record<string, string[]> = {
  ufo: ["ovni", "ovnis"],
  ufos: ["ovni", "ovnis"],
  uap: ["fenomenos aereos anomalos", "fenomeno aereo anomalo", "fenomeni aerei anomali"],
  sighting: ["avistamient*", "avvistament*", "observation*", "observac*"],
  sightings: ["avistamient*", "avvistament*", "observation*", "observac*"],
  unidentified: ["no identificad*", "non identificat*", "uidentificer*", "nao identificad*"],
  witness: ["testig*", "testimon*", "vidne*", "testemunh*"],
  witnesses: ["testig*", "testimon*", "vidne*", "testemunh*"],
  light: ["luz", "luces", "luce", "luci", "lys"],
  lights: ["luz", "luces", "luce", "luci", "lys"],
  drone: ["dron", "drones"],
  drones: ["dron", "drones"],
  pilot: ["piloto*", "pilota", "piloti"],
  balloon: ["globo*", "pallon*", "ballon*", "balao"],
  satellite: ["satelite*", "satellit*"],
  satellites: ["satelite*", "satellit*"],
  sphere: ["esfera*", "sfera", "sfere", "kugle"],
  orb: ["esfera*", "sfera", "kugle"],
  triangle: ["triangul*", "triangol*", "trekant*"],
  object: ["objeto*", "oggett*", "objekt*"],
  aircraft: ["aeronave*", "avion*"],
  airplane: ["avion*", "aereo", "aereos"],
  fireball: ["bola de fuego", "bolido*", "palla di fuoco", "ildkugle"],
  meteor: ["meteor*", "bolido*"],
};

function also(core: string): string {
  const alts = ALSO[core.toLowerCase()];
  if (!alts) return `"${core}"`;
  return `("${core}" OR ${alts.map((a) => (a.endsWith("*") ? `"${a.slice(0, -1)}"*` : `"${a}"`)).join(" OR ")})`;
}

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
      return core ? (prefix ? `"${core}"*` : also(core)) : "";
    })
    .filter(Boolean)
    .slice(0, 12);
  if (!tokens.length) return null;
  // FTS5 needs an explicit AND after a parenthesized group; plain strings may sit side by side.
  const all = tokens.some((t) => t.startsWith("(")) ? tokens.join(" AND ") : tokens.join(" ");
  const pieces = cores.flatMap((c) => c.split("-"));
  const joined = pieces.join("");
  if (pieces.length >= 2 && pieces.length <= 3 && /^\p{L}+$/u.test(joined) && joined.length <= 16) {
    return `(${all}) OR "${joined}"`;
  }
  return all;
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

// One D1 round trip for several reads; drizzle's own batch cannot bind the parameters of raw queries.
async function batchAll(db: Db, queries: SQL[]): Promise<unknown[][]> {
  const d1 = db.$client;
  const results = await d1.batch(queries.map((q) => {
    const { sql: text, params } = db.all(q).getQuery();
    return d1.prepare(text).bind(...params);
  }));
  return results.map((r) => r.results);
}

type HitRow = SearchHit & { recordTitle: string | null; thumbnail: string | null; duration: number | null; mediaPath: string | null };

// With the weights given through rank, FTS5 orders the matches itself, so snippet() and the record
// lookup run only on the rows kept rather than on every match.
function rankedHits(q: string, weights: string, filter: SQL, limit: number, tokens: number, offset = 0) {
  return sql`SELECT h.kind, h.ref, h.title, h.snippet, records.type AS recordType, records.title AS recordTitle,
      COALESCE(dvids.thumbnail, records.thumbnail_url) AS thumbnail,
      COALESCE(dvids.duration, ${primaryMedia("duration_s")}) AS duration, ${primaryMedia("path")} AS mediaPath
    FROM (SELECT rowid AS id, rank AS score, kind, ref, title, snippet(search_fts, 3, '‹', '›', '…', ${tokens}) AS snippet
      FROM search_fts WHERE search_fts MATCH ${q} AND rank MATCH ${weights} ${filter} ORDER BY rank LIMIT ${limit} OFFSET ${offset}) h
    LEFT JOIN records ON h.kind IN ('record', 'document') AND records.slug = h.ref
    LEFT JOIN dvids ON dvids.id = records.dvids_id
    ORDER BY h.score, h.id`;
}

function toHit({ recordTitle, thumbnail, duration, mediaPath, ...h }: HitRow): SearchHit {
  const hit: SearchHit = h;
  if (h.kind === "document") hit.recordTitle = recordTitle;
  if (h.kind === "record" && h.recordType && PLAYABLE.includes(h.recordType)) {
    Object.assign(hit, { thumbnail, duration, mediaPath: thumbnail ? null : mediaPath });
  }
  return hit;
}

export async function search(db: Db, input: string, kind?: SearchKind, limit = 50, offset = 0) {
  const q = toFtsQuery(input);
  if (!q) return { hits: [] as SearchHit[], textHits: [] as SearchHit[], counts: {} as Record<string, number> };
  const kindFilter =
    kind === "video" ? sql`AND kind = 'record' AND ref IN ${playableRefs}`
    : kind ? sql`AND kind = ${kind}`
    : sql``;
  // Title matches outrank body matches, so on an unfiltered search the documents' own text gets its
  // own short list: the best chunk from each of the top few records.
  const [hitRows, counts, textRows = []] = await batchAll(db, [
    rankedHits(q, "bm25(0, 0, 4, 1)", kindFilter, limit, 12, offset),
    sql`SELECT kind, count(*) AS n, sum(kind = 'record' AND ref IN ${playableRefs}) AS videos
      FROM search_fts WHERE search_fts MATCH ${q} GROUP BY kind`,
    ...(kind || offset > 0 ? [] : [rankedHits(q, "bm25(0, 0, 0, 1)", sql`AND kind = 'document'`, 40, 16)]),
  ]) as [HitRow[], { kind: string; n: number; videos: number }[], HitRow[]?];
  const seen = new Set<string>();
  const textHits = textRows.filter((h) => !seen.has(h.ref) && seen.add(h.ref)).slice(0, 5)
    .map(({ kind, ref, title, snippet, recordTitle }) => ({ kind, ref, title, snippet, recordTitle }));
  const byKind: Record<string, number> = Object.fromEntries(counts.map((c) => [c.kind, c.n]));
  byKind.video = counts.reduce((n, c) => n + c.videos, 0);
  return { hits: hitRows.map(toHit), textHits, counts: byKind };
}

export type ScanHit = { slug: string; page: number; snippet: string; title: string | null };

// The Blue Book scans' machine-read text, one row per page in its own database. Results are the best
// page from each matching file, grouped in SQL before LIMIT/OFFSET so pagination never skips files
// or returns empty middle pages. A failure there leaves the rest of the search page working.
export async function searchScans(bb: Db, db: Db, input: string, limit = 50, offset = 0) {
  const q = toFtsQuery(input);
  const none = { hits: [] as ScanHit[], pages: 0, files: 0 };
  if (!q) return none;
  try {
    const [best, [count]] = await batchAll(bb, [
      sql`SELECT b.rowid / 10000 AS naid, b.rowid % 10000 AS page, snippet(bluebook_fts, 0, '‹', '›', '…', 16) AS snippet
        FROM (
          SELECT rowid, min(rank) AS best_rank
          FROM bluebook_fts
          WHERE bluebook_fts MATCH ${q}
          GROUP BY rowid / 10000
          ORDER BY best_rank, rowid
          LIMIT ${limit} OFFSET ${offset}
        ) best
        JOIN bluebook_fts b ON b.rowid = best.rowid
        WHERE b.bluebook_fts MATCH ${q}
        ORDER BY best.best_rank, best.rowid`,
      sql`SELECT count(*) AS pages, count(DISTINCT rowid / 10000) AS files FROM bluebook_fts WHERE bluebook_fts MATCH ${q}`,
    ]) as [{ naid: number; page: number; snippet: string }[], { pages: number; files: number }[]];
    const slugs = best.map((r) => `bluebook-${r.naid}`);
    const titles = slugs.length
      ? new Map((await db.select({ slug: records.slug, title: records.title }).from(records).where(inArray(records.slug, slugs))).map((r) => [r.slug, r.title]))
      : new Map<string, string | null>();
    const hits = best.map((r, i) => ({ slug: slugs[i], page: r.page, snippet: r.snippet, title: titles.get(slugs[i]) ?? null }));
    return { hits, pages: count.pages, files: count.files };
  } catch (e) {
    console.error("blue book search failed", e);
    return none;
  }
}

export async function getRecordText(
  db: Db,
  bb: Db | null,
  slug: string,
  opts: { page?: number; from?: number; to?: number } = {},
) {
  const [rec] = await db.select({ slug: records.slug, title: records.title, collection: records.collection })
    .from(records).where(sql`${records.slug} = ${slug}`);
  if (!rec) return null;

  const bbMatch = /^bluebook-(\d+)$/.exec(slug);
  if (bbMatch && bb) {
    const naid = Number(bbMatch[1]);
    const baseRow = naid * 10000;
    const [[countRow]] = await batchAll(bb, [
      sql`SELECT count(*) AS n, max(rowid % 10000) AS maxPage FROM bluebook_fts WHERE rowid BETWEEN ${baseRow} AND ${baseRow + 9999}`,
    ]) as [{ n: number; maxPage: number | null }[]];
    const totalIndexedPages = countRow?.n ?? 0;
    const maxPage = countRow?.maxPage ?? 0;

    let rows: { page: number; text: string }[] = [];
    if (opts.page != null) {
      const [r] = await batchAll(bb, [
        sql`SELECT rowid % 10000 AS page, body AS text FROM bluebook_fts WHERE rowid = ${baseRow + opts.page}`,
      ]) as [{ page: number; text: string }[]];
      rows = r;
    } else {
      const from = opts.from ?? 1;
      const to = opts.to ?? (from + 19);
      const [r] = await batchAll(bb, [
        sql`SELECT rowid % 10000 AS page, body AS text FROM bluebook_fts
          WHERE rowid BETWEEN ${baseRow + from} AND ${baseRow + to} ORDER BY rowid`,
      ]) as [{ page: number; text: string }[]];
      rows = r;
    }
    return {
      slug: rec.slug,
      title: rec.title,
      source: "bluebook_ocr" as const,
      totalIndexedPages,
      maxPage,
      pages: rows,
    };
  }

  const allChunks = await db.all<{ title: string; text: string }>(sql`
    SELECT title, body AS text FROM search_fts WHERE kind = 'document' AND ref = ${slug} ORDER BY rowid
  `);
  const perPage = 20;
  const page = opts.page ?? 1;
  const totalChunks = allChunks.length;
  const totalPages = Math.max(1, Math.ceil(totalChunks / perPage));
  const slice = allChunks.slice((page - 1) * perPage, page * perPage).map((c, i) => ({
    index: (page - 1) * perPage + i + 1,
    title: c.title,
    text: c.text,
  }));
  return {
    slug: rec.slug,
    title: rec.title,
    source: "document_text" as const,
    totalChunks,
    page,
    pages: totalPages,
    chunks: slice,
  };
}
