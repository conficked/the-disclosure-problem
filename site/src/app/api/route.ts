import { SITE_URL } from "@/lib/config";

export function GET() {
  return Response.redirect(`${SITE_URL}/about/api`, 302);
}
