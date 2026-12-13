import { getBlueBookDb, getDb } from "@/db/client";
import { apiError, apiJson, apiOptions, parseSearchKind } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { hrefFor, search, searchScans } from "@/lib/queries/search";

export const OPTIONS = apiOptions;

const SEARCH_PARAMS = new Set(["q", "kind", "limit", "page"]);
const MAX_SEARCH_PAGE = 20;

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  for (const k of sp.keys()) {
    if (!SEARCH_PARAMS.has(k)) {
      return apiError(`unknown parameter: ${k}. allowed: q, kind, limit, page`, 400);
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

  const rawPage = sp.get("page")?.trim();
  let page = 1;
  if (rawPage) {
    if (!/^\d+$/.test(rawPage)) return apiError(`invalid page: expected integer between 1 and ${MAX_SEARCH_PAGE}`, 400);
    page = Number(rawPage);
    if (page < 1 || page > MAX_SEARCH_PAGE) return apiError(`invalid page: must be between 1 and ${MAX_SEARCH_PAGE}`, 400);
  }
  const offset = (page - 1) * limit;

  const key = `api:v1:search:${kind ?? "all"}:${limit}:${page}:${q.toLowerCase()}`;
  const data = await cached(key, async () => {
    const db = getDb();
    if (kind === "scan") {
      const res = await searchScans(getBlueBookDb(), db, q, limit, offset);
      const rawPages = Math.max(1, Math.ceil(res.files / limit));
      const pages = Math.min(MAX_SEARCH_PAGE, rawPages);
      return {
        query: q,
        kind: "scan",
        total: res.files,
        page,
        limit,
        pages,
        maxPage: MAX_SEARCH_PAGE,
        truncated: rawPages > MAX_SEARCH_PAGE,
        counts: { scan: res.files },
        files: res.files,
        matchingPages: res.pages,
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
    const res = await search(db, q, kind, limit, offset);
    const total = kind
      ? (res.counts[kind] ?? 0)
      : Object.entries(res.counts).filter(([k]) => k !== "video").reduce((s, [, n]) => s + n, 0);
    const rawPages = Math.max(1, Math.ceil(total / limit));
    const pages = Math.min(MAX_SEARCH_PAGE, rawPages);
    return {
      query: q,
      kind: kind ?? "all",
      total,
      page,
      limit,
      pages,
      maxPage: MAX_SEARCH_PAGE,
      truncated: rawPages > MAX_SEARCH_PAGE,
      counts: res.counts,
      hits: res.hits.map((h) => ({
        ...h,
        url: `${SITE_URL}${hrefFor(h.kind, h.ref)}`,
      })),
    };
  });
  return apiJson(data, 200, 300, request);
}
