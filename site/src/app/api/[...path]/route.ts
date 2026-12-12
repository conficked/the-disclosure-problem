import { apiJson, apiOptions } from "@/lib/api";
import { SITE_URL } from "@/lib/config";

export const OPTIONS = apiOptions;

export function GET() {
  return apiJson(
    {
      error: "endpoint not found",
      index: `${SITE_URL}/api/v1`,
      docs: `${SITE_URL}/about/api`,
    },
    404,
    0,
  );
}
