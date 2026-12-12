import { getDb } from "@/db/client";
import { apiJson } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_URL } from "@/lib/config";
import { listPeople } from "@/lib/queries/people";

export async function GET() {
  const data = await cached("api:v1:people", async () => {
    const rows = await listPeople(getDb());
    return {
      total: rows.length,
      rows: rows.map((p) => ({
        ...p,
        url: `${SITE_URL}/people/${encodeURIComponent(p.personId)}`,
      })),
    };
  });
  return apiJson(data, 200, 300);
}
