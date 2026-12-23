import { SITE_URL } from "@/lib/config";

// Crawlers get every record page once via the sitemap.
// Search results, the random redirect and filtered listings are left out: their URL combinations are endless.
const ROBOTS = `User-agent: meta-externalagent
Disallow: /

User-agent: meta-externalfetcher
Disallow: /

User-agent: FacebookBot
Disallow: /

User-agent: facebookexternalhit
Disallow: /

# Fetches a page when someone asks their Claude about it, like a visitor.
User-agent: Claude-User
Allow: /

# Anthropic crawlers: record, claim and API pages, slowly. Filtered listings stay off.
User-agent: ClaudeBot
User-agent: Claude-SearchBot
Crawl-delay: 10
Allow: /
Allow: /api/v1
Disallow: /search
Disallow: /random
Disallow: /*?

User-agent: *
Allow: /
Allow: /api/v1
Disallow: /search
Disallow: /random
Disallow: /*?

Sitemap: ${SITE_URL}/sitemap.xml
`;

export function GET() {
  return new Response(ROBOTS, { headers: { "content-type": "text/plain", "cache-control": "public, max-age=86400" } });
}
