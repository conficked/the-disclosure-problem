import { NextResponse, type NextRequest } from "next/server";

// Anthropic bots are allowed again (2026-12-23). robots.txt gives ClaudeBot and Claude-SearchBot a
// Crawl-delay and keeps them off filtered URLs; a Cloudflare WAF rule enforces that at the edge.
const BLOCKED_UA = /meta-externalagent|meta-externalfetcher|facebookbot|facebookexternalhit/i;

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/robots.txt") {
    return NextResponse.next();
  }
  const ua = request.headers.get("user-agent") ?? "";
  if (BLOCKED_UA.test(ua)) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return NextResponse.next();
}
