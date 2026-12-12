import { SITE_URL, VERDICTS, type Verdict } from "./config";
import type { ClaimFilters } from "./queries/claims";
import type { RecordFilters } from "./queries/records";
import { SEARCH_KINDS, type SearchKind } from "./queries/search";

export function apiJson(data: unknown, status = 200, maxAge = 300): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": status === 200 ? `public, max-age=${maxAge}, s-maxage=${maxAge}` : "no-store",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
    },
  });
}

export function apiError(message: string, status = 400): Response {
  return apiJson({ error: message }, status, 0);
}

export function intParam(sp: URLSearchParams, name: string, min?: number, max?: number): number | undefined {
  const raw = sp.get(name);
  if (raw == null || raw.trim() === "") return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n)) return undefined;
  if (min != null && n < min) return min;
  if (max != null && n > max) return max;
  return n;
}

export function boolParam(sp: URLSearchParams, name: string): boolean | undefined {
  const raw = sp.get(name)?.trim().toLowerCase();
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  return undefined;
}

export function parseRecordFilters(sp: URLSearchParams): RecordFilters {
  const sort = sp.get("sort");
  return {
    tranche: intParam(sp, "tranche", 1, 999),
    collection: sp.get("collection")?.trim() || undefined,
    agency: sp.get("agency")?.trim() || undefined,
    type: sp.get("type")?.trim() || undefined,
    year: intParam(sp, "year", 1900, 2100),
    decade: intParam(sp, "decade", 0, 2100),
    redacted: boolParam(sp, "redacted"),
    featured: boolParam(sp, "featured"),
    hostedMedia: boolParam(sp, "hosted"),
    sort: sort === "release" || sort === "incident" || sort === "title" ? sort : undefined,
    page: intParam(sp, "page", 1, 10000) ?? 1,
  };
}

export function parseClaimFilters(sp: URLSearchParams): ClaimFilters {
  const status = sp.get("status")?.trim();
  const ev = sp.get("evidenceState")?.trim() ?? sp.get("evidence")?.trim();
  return {
    status: status && status in VERDICTS ? (status as Verdict) : undefined,
    person: sp.get("person")?.trim() || undefined,
    venue: sp.get("venue")?.trim() || undefined,
    claimType: sp.get("claimType")?.trim() ?? sp.get("type")?.trim() ?? undefined,
    year: sp.get("year")?.trim() || undefined,
    evidenceState: ev === "none" || ev === "contextual_only" || ev === "has_evidence" ? ev : undefined,
    page: intParam(sp, "page", 1, 1000) ?? 1,
  };
}

export function parseSearchKind(raw: string | null): SearchKind | undefined {
  if (!raw) return undefined;
  const k = raw.trim() as SearchKind;
  return (SEARCH_KINDS as readonly string[]).includes(k) ? k : undefined;
}

export function xmlEscape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export type RssItem = {
  title: string;
  link: string;
  guid: string;
  description: string;
  pubDate?: string | null;
  category?: string;
};

function toRfc2822(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? `${dateStr}T00:00:00Z` : dateStr;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toUTCString();
}

export function renderRssFeed(opts: { title: string; description: string; builtAt?: string | null; items: RssItem[] }): string {
  const lastBuild = toRfc2822(opts.builtAt) ?? new Date().toUTCString();
  const itemsXml = opts.items
    .map((it) => {
      const pub = toRfc2822(it.pubDate);
      return [
        "  <item>",
        `    <title>${xmlEscape(it.title)}</title>`,
        `    <link>${xmlEscape(it.link)}</link>`,
        `    <guid isPermaLink="false">${xmlEscape(it.guid)}</guid>`,
        it.category ? `    <category>${xmlEscape(it.category)}</category>` : null,
        pub ? `    <pubDate>${pub}</pubDate>` : null,
        `    <description>${xmlEscape(it.description)}</description>`,
        "  </item>",
      ].filter(Boolean).join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "<channel>",
    `  <title>${xmlEscape(opts.title)}</title>`,
    `  <link>${SITE_URL}</link>`,
    `  <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />`,
    `  <description>${xmlEscape(opts.description)}</description>`,
    "  <language>en-us</language>",
    `  <lastBuildDate>${lastBuild}</lastBuildDate>`,
    itemsXml,
    "</channel>",
    "</rss>",
    "",
  ].join("\n");
}
