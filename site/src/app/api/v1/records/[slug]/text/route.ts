import { getBlueBookDb, getDb } from "@/db/client";
import { apiError, apiJson, apiOptions } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { getRecordText } from "@/lib/queries/search";

export const OPTIONS = apiOptions;

const TEXT_PARAMS = new Set(["page", "from", "to"]);

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!slug || slug.length > 200) return apiError("invalid slug", 400);

  const sp = new URL(request.url).searchParams;
  for (const k of sp.keys()) {
    if (!TEXT_PARAMS.has(k)) {
      return apiError(`unknown parameter: ${k}. allowed: page, from, to`, 400);
    }
  }

  const parsePos = (name: string, max: number) => {
    const raw = sp.get(name)?.trim();
    if (!raw) return { ok: true as const, value: undefined };
    if (!/^\d+$/.test(raw)) return { ok: false as const, error: `invalid ${name}: expected integer` };
    const n = Number(raw);
    if (n < 1 || n > max) return { ok: false as const, error: `invalid ${name}: must be between 1 and ${max}` };
    return { ok: true as const, value: n };
  };

  const page = parsePos("page", 9999);
  if (!page.ok) return apiError(page.error, 400);
  const from = parsePos("from", 9999);
  if (!from.ok) return apiError(from.error, 400);
  const to = parsePos("to", 9999);
  if (!to.ok) return apiError(to.error, 400);

  if (page.value != null && (from.value != null || to.value != null)) {
    return apiError("specify either page or from/to, not both", 400);
  }
  if (from.value != null && to.value != null) {
    if (to.value < from.value) return apiError("to must be >= from", 400);
    if (to.value - from.value >= 25) return apiError("page range too large (max 25 pages per request)", 400);
  }

  const opts = { page: page.value, from: from.value, to: to.value };
  const key = `api:v1:record-text:${slug}:${JSON.stringify(opts)}`;
  const data = await cached(key, async () => {
    const bb = /^bluebook-\d+$/.test(slug) ? getBlueBookDb() : null;
    const res = await getRecordText(getDb(), bb, slug, opts);
    if (!res) return null;
    return {
      url: `${SITE_URL}/records/${encodeURIComponent(res.slug)}`,
      ...res,
    };
  });
  if (!data) return apiError("record not found", 404);
  return apiJson(data, 200, 3600, request);
}
