import { getDb } from "@/db/client";
import { apiError, apiJson, apiOptions, appliedFilters, parseRecordFiltersStrict } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { listRecords, PAGE_SIZE } from "@/lib/queries/records";

export const OPTIONS = apiOptions;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = parseRecordFiltersStrict(url.searchParams);
  if (!parsed.ok) return apiError(parsed.error, 400);
  const filters = parsed.value;
  const key = `api:v1:records:${JSON.stringify(filters)}`;
  const data = await cached(key, async () => {
    const res = await listRecords(getDb(), filters);
    const page = filters.page ?? 1;
    return {
      total: res.total,
      page,
      pageSize: PAGE_SIZE,
      pages: Math.max(1, Math.ceil(res.total / PAGE_SIZE)),
      filters: appliedFilters(filters),
      rows: res.rows.map((r) => ({
        ...r,
        redacted: Boolean(r.redacted),
        featured: Boolean(r.featured),
        url: `${SITE_URL}/records/${encodeURIComponent(r.slug)}`,
      })),
    };
  });
  return apiJson(data, 200, 300, request);
}
