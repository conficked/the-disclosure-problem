import { getBlueBookDb, getDb } from "@/db/client";
import { apiError, apiJson, apiOptions, parseSearchKind } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { hrefFor, search, searchScans } from "@/lib/queries/search";

export const OPTIONS = apiOptions;

const SEARCH_PARAMS = new Set(["q", "kind", "limit"]);

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  for (const k of sp.keys()) {
    if (!SEARCH_PARAMS.has(k)) {
      return apiError(`unknown parameter: ${k}. allowed: q, kind, limit`, 400);
    }
  }
  const q = (sp.get("q") ?? "").trim();
  if (!q) return apiError("missing q parameter", 400);
  if (q.length > 200) return apiError("q parameter too long (max 200 characters)", 400);

  const rawKind = sp.get("kind");
  const kind = parseSearchKind(rawKind);
  if (rawKind && !kind) {
    return apiError("invalid kind parameter", 400);
  }
  const rawLimit = sp.get("limit")?.trim();
  let limit = 25;
  if (rawLimit) {
    if (!/^\d+$/.test(rawLimit)) return apiError("invalid limit: expected integer between 1 and 50", 400);
    limit = Number(rawLimit);
    if (limit < 1 || limit > 50) return apiError("invalid limit: must be between 1 and 50", 400);
  }

  const key = `api:v1:search:${kind ?? "all"}:${limit}:${q.toLowerCase()}`;
  const data = await cached(key, async () => {
    const db = getDb();
    if (kind === "scan") {
      const res = await searchScans(getBlueBookDb(), db, q, limit);
      return {
        query: q,
        kind: "scan",
        counts: { scan: res.files },
        files: res.files,
        pages: res.pages,
        hits: res.hits.map((h) => ({
          kind: "scan",
          ref: h.slug,
          slug: h.slug,
          page: h.page,
          title: h.title,
          snippet: h.snippet,
          url: `${SITE_URL}/records/${encodeURIComponent(h.slug)}#page=${h.page}`,
        })),
      };
    }
    const res = await search(db, q, kind, limit);
    return {
      query: q,
      kind: kind ?? "all",
      counts: res.counts,
      hits: res.hits.map((h) => ({
        ...h,
        url: `${SITE_URL}${hrefFor(h.kind, h.ref)}`,
      })),
    };
  });
  return apiJson(data, 200, 300, request);
}
