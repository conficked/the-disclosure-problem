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

User-agent: ClaudeBot
Disallow: /

User-agent: Claude-Web
Disallow: /

User-agent: Claude-SearchBot
Disallow: /

User-agent: Claude-User
Disallow: /

User-agent: anthropic-ai
Disallow: /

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
