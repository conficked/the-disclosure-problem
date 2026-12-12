import { getDb } from "@/db/client";
import { apiError, apiJson, apiOptions, splitRoles } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { getPerson } from "@/lib/queries/people";

export const OPTIONS = apiOptions;

export async function GET(request: Request, ctx: { params: Promise<{ personId: string }> }) {
  const { personId } = await ctx.params;
  if (!personId || personId.length > 200) return apiError("invalid personId", 400);
  const data = await cached(`api:v1:person:${personId}`, async () => {
    const detail = await getPerson(getDb(), personId);
    if (!detail) return null;
    return {
      url: `${SITE_URL}/people/${encodeURIComponent(detail.person.personId)}`,
      person: {
        ...detail.person,
        roles: splitRoles(detail.person.roles),
      },
      mix: detail.mix,
      claims: {
        total: detail.claims.total,
        rows: detail.claims.rows.map((c) => ({
          ...c,
          url: `${SITE_URL}/claims/${encodeURIComponent(c.claimId)}`,
        })),
      },
      appearances: detail.appearances.map((a) => ({
        ...a,
        url: `${SITE_URL}/hearings/${encodeURIComponent(a.hearing.hearingId)}`,
      })),
      citedRecords: detail.cited.map((r) => ({
        ...r,
        url: `${SITE_URL}/records/${encodeURIComponent(r.slug)}`,
      })),
      posts: detail.posts,
    };
  });
  if (!data) return apiError("person not found", 404);
  return apiJson(data, 200, 300, request);
}
