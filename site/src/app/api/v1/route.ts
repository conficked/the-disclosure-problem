import { getDb } from "@/db/client";
import { apiJson, apiOptions } from "@/lib/api";
import { cached } from "@/lib/cached";
import { COLLECTIONS, SITE_NAME, SITE_URL } from "@/lib/config";
import { getSiteMeta } from "@/lib/queries/releases";

export const OPTIONS = apiOptions;

export async function GET(request: Request) {
  const data = await cached("api:v1:index", async () => {
    const meta = await getSiteMeta(getDb());
    return {
      name: SITE_NAME,
      version: "v1",
      url: SITE_URL,
      docs: `${SITE_URL}/about/api`,
      feed: `${SITE_URL}/rss.xml`,
      license: "CC0-1.0",
      builtAt: meta.built_at ?? null,
      counts: {
        records: Number(meta.record_count ?? 0),
        trancheRecords: Number(meta.tranche_record_count ?? 0),
        collections: Object.keys(COLLECTIONS).length,
      },
      endpoints: {
        records: `${SITE_URL}/api/v1/records`,
        recordDetail: `${SITE_URL}/api/v1/records/{slug}`,
        recordText: `${SITE_URL}/api/v1/records/{slug}/text`,
        claims: `${SITE_URL}/api/v1/claims`,
        claimDetail: `${SITE_URL}/api/v1/claims/{claimId}`,
        people: `${SITE_URL}/api/v1/people`,
        personDetail: `${SITE_URL}/api/v1/people/{personId}`,
        search: `${SITE_URL}/api/v1/search?q={query}`,
      },
    };
  });
  return apiJson(data, 200, 300, request);
}
