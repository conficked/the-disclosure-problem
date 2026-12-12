import { getBlueBookDb, getDb } from "@/db/client";
import { apiError, apiJson, intParam, parseSearchKind } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { hrefFor, search, searchScans } from "@/lib/queries/search";

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const q = (sp.get("q") ?? "").trim();
  if (!q) return apiError("missing q parameter", 400);
  if (q.length > 200) return apiError("q parameter too long (max 200 characters)", 400);

  const rawKind = sp.get("kind");
  const kind = parseSearchKind(rawKind);
  if (rawKind && !kind) {
    return apiError("invalid kind parameter", 400);
  }
  const limit = intParam(sp, "limit", 1, 50) ?? 25;

  const key = `api:v1:search:${kind ?? "all"}:${limit}:${q.toLowerCase()}`;
  const data = await cached(key, async () => {
    const db = getDb();
    if (kind === "scan") {
      const res = await searchScans(getBlueBookDb(), db, q, limit);
      return {
        query: q,
        kind: "scan",
        files: res.files,
        pages: res.pages,
        hits: res.hits.map((h) => ({
          ...h,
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
  return apiJson(data, 200, 300);
}
