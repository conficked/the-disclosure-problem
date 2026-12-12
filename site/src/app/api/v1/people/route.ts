import { getDb } from "@/db/client";
import { apiJson, apiOptions, splitRoles } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { listPeople } from "@/lib/queries/people";

export const OPTIONS = apiOptions;

export async function GET(request: Request) {
  const data = await cached("api:v1:people", async () => {
    const rows = await listPeople(getDb());
    return {
      total: rows.length,
      rows: rows.map((p) => ({
        ...p,
        roles: splitRoles(p.roles),
        url: `${SITE_URL}/people/${encodeURIComponent(p.personId)}`,
      })),
    };
  });
  return apiJson(data, 200, 300, request);
}
