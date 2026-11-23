import { getDb } from "@/db/client";
import { randomClaimId } from "@/lib/queries/claims";
import { randomRecordSlug } from "@/lib/queries/records";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const db = getDb();
  const target = url.searchParams.get("kind") === "claim"
    ? `/claims/${await randomClaimId(db)}`
    : `/records/${await randomRecordSlug(db)}`;
  return new Response(null, { status: 302, headers: { location: target, "cache-control": "no-store" } });
}
