import { getDb } from "@/db/client";
import { apiError, apiJson, apiOptions, resolveThumbnail } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { mediaBaseUrl } from "@/lib/env";
import { mediaUrl } from "@/lib/media";
import { getRecord } from "@/lib/queries/records";

export const OPTIONS = apiOptions;

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!slug || slug.length > 200) return apiError("invalid slug", 400);
  const data = await cached(`api:v1:record:${slug}`, async () => {
    const detail = await getRecord(getDb(), slug);
    if (!detail) return null;
    const base = mediaBaseUrl();
    return {
      url: `${SITE_URL}/records/${encodeURIComponent(detail.record.slug)}`,
      record: {
        ...detail.record,
        redacted: Boolean(detail.record.redacted),
        featured: Boolean(detail.record.featured),
        thumbnailUrl: resolveThumbnail(base, detail.record.thumbnailUrl),
      },
      media: detail.media.map((m) => ({
        ...m,
        url: m.path ? mediaUrl(base, m.path) : null,
      })),
      dvids: detail.dvids,
      claims: detail.claims.map((c) => ({
        ...c,
        url: `${SITE_URL}/claims/${encodeURIComponent(c.claimId)}`,
      })),
      documents: detail.documents,
      related: detail.related.map((r) => ({
        ...r,
        url: `${SITE_URL}/records/${encodeURIComponent(r.slug)}`,
      })),
    };
  });
  if (!data) return apiError("record not found", 404);
  return apiJson(data, 200, 300, request);
}
