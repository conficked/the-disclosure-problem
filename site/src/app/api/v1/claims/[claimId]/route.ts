import { getDb } from "@/db/client";
import { apiError, apiJson } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { getClaim } from "@/lib/queries/claims";

export async function GET(_request: Request, ctx: { params: Promise<{ claimId: string }> }) {
  const { claimId } = await ctx.params;
  if (!claimId || claimId.length > 200) return apiError("invalid claimId", 400);
  const data = await cached(`api:v1:claim:${claimId}`, async () => {
    const detail = await getClaim(getDb(), claimId);
    if (!detail) return null;
    return {
      url: `${SITE_URL}/claims/${encodeURIComponent(detail.claim.claimId)}`,
      claim: detail.claim,
      stats: detail.stats,
      person: {
        ...detail.person,
        url: `${SITE_URL}/people/${encodeURIComponent(detail.person.personId)}`,
      },
      evidence: detail.evidence,
      records: detail.records.map((r) => ({
        ...r,
        url: `${SITE_URL}/records/${encodeURIComponent(r.slug)}`,
      })),
      appearances: detail.appearances.map((a) => ({
        ...a,
        url: `${SITE_URL}/hearings/${encodeURIComponent(a.hearing.hearingId)}`,
      })),
    };
  });
  if (!data) return apiError("claim not found", 404);
  return apiJson(data, 200, 300);
}
