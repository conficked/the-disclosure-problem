import { SITE_URL } from "@/lib/config";

// Crawlers (search engines and AI, training included) get every record page once via the sitemap.
// Search results, the random redirect and filtered listings are left out: their URL combinations are endless.
const ROBOTS = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /search
Disallow: /random
Disallow: /*?

Sitemap: ${SITE_URL}/sitemap.xml
`;

export function GET() {
  return new Response(ROBOTS, { headers: { "content-type": "text/plain", "cache-control": "public, max-age=86400" } });
}
