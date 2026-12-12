import { getDb } from "@/db/client";
import { apiJson, parseClaimFilters } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { CLAIMS_PAGE_SIZE, listClaims } from "@/lib/queries/claims";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const filters = parseClaimFilters(url.searchParams);
  const key = `api:v1:claims:${JSON.stringify(filters)}`;
  const data = await cached(key, async () => {
    const res = await listClaims(getDb(), filters);
    const page = filters.page ?? 1;
    return {
      total: res.total,
      page,
      pageSize: CLAIMS_PAGE_SIZE,
      pages: Math.max(1, Math.ceil(res.total / CLAIMS_PAGE_SIZE)),
      rows: res.rows.map((c) => ({
        ...c,
        url: `${SITE_URL}/claims/${encodeURIComponent(c.claimId)}`,
      })),
    };
  });
  return apiJson(data, 200, 300);
}
