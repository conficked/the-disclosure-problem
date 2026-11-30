import { inArray, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { dvids, records } from "@/db/schema";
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
      if (h.kind === "document") h.recordTitle = m.title;
      if (h.kind === "record" && m.type && PLAYABLE.includes(m.type)) {
        h.thumbnail = m.thumbnail;
        h.duration = m.duration;
        h.mediaPath = m.thumbnail ? null : m.mediaPath;
      }
    }
  }
  return { hits, textHits, counts: { ...Object.fromEntries(counts.map((c) => [c.kind, c.n])), video: videos } };
}

export type ScanHit = { slug: string; page: number; snippet: string; title: string | null };

// The Blue Book scans' machine-read text, one row per page in its own database. Results are the best
// page from each matching file. A failure there leaves the rest of the search page working.
export async function searchScans(bb: Db, db: Db, input: string, limit = 50) {
  const q = toFtsQuery(input);
  const none = { hits: [] as ScanHit[], pages: 0, files: 0 };
  if (!q) return none;
  try {
    const [rows, [count]] = await Promise.all([
      bb.all<{ naid: number; page: number; snippet: string }>(sql`SELECT naid, page,
        snippet(bluebook_fts, 2, '‹', '›', '…', 16) AS snippet
        FROM bluebook_fts WHERE bluebook_fts MATCH ${q} ORDER BY rank LIMIT ${limit * 6}`),
      bb.all<{ pages: number; files: number }>(sql`SELECT count(*) AS pages, count(DISTINCT naid) AS files
        FROM bluebook_fts WHERE bluebook_fts MATCH ${q}`),
    ]);
    const seen = new Set<number>();
    const best = rows.filter((r) => !seen.has(r.naid) && seen.add(r.naid)).slice(0, limit);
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
