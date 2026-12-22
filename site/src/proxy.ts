import { NextResponse, type NextRequest } from "next/server";

const BLOCKED_UA =
  /meta-externalagent|meta-externalfetcher|facebookbot|facebookexternalhit|claudebot|claude-web|claude-searchbot|claude-user|anthropic-ai/i;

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
