import { SITE_URL, VERDICTS, type Verdict } from "./config";
import type { ClaimFilters } from "./queries/claims";
import type { RecordFilters } from "./queries/records";
import { SEARCH_KINDS, type SearchKind } from "./queries/search";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
  "access-control-allow-headers": "Content-Type, Accept, If-None-Match",
  "access-control-max-age": "86400",
} as const;

export function weakEtag(body: string): string {
  // Fast deterministic 64-bit-ish FNV-1a pair for weak ETag conditional polling (304).
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < body.length; i++) {
    const c = body.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `W/"${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}-${body.length.toString(16)}"`;
}

export function apiOptions(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function apiJson(data: unknown, status = 200, maxAge = 300, request?: Request): Response {
  const body = JSON.stringify(data);
  const etag = status === 200 ? weakEtag(body) : null;
  const headers: Record<string, string> = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": status === 200 ? `public, max-age=${maxAge}, s-maxage=${maxAge}` : "no-store",
    "access-control-allow-origin": "*",
    "x-content-type-options": "nosniff",
  };
  if (etag) {
    headers.etag = etag;
    const inm = request?.headers.get("if-none-match");
    if (inm && inm.split(",").map((s) => s.trim()).includes(etag)) {
      return new Response(null, { status: 304, headers });
    }
  }
  return new Response(body, { status, headers });
}

export function apiError(message: string, status = 400): Response {
  return apiJson({ error: message }, status, 0);
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function intParam(sp: URLSearchParams, name: string, min?: number, max?: number): number | undefined {
  const raw = sp.get(name);
  if (raw == null || raw.trim() === "") return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n)) return undefined;
  if (min != null && n < min) return min;
  if (max != null && n > max) return max;
  return n;
}

function strictInt(sp: URLSearchParams, name: string, min: number, max: number): ParseResult<number | undefined> {
  const raw = sp.get(name);
  if (raw == null || raw.trim() === "") return { ok: true, value: undefined };
  if (!/^-?\d+$/.test(raw.trim())) return { ok: false, error: `invalid ${name}: expected integer` };
  const n = Number(raw.trim());
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    return { ok: false, error: `invalid ${name}: must be between ${min} and ${max}` };
  }
  return { ok: true, value: n };
}

export function boolParam(sp: URLSearchParams, name: string): boolean | undefined {
  const raw = sp.get(name)?.trim().toLowerCase();
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  return undefined;
}

function strictBool(sp: URLSearchParams, name: string): ParseResult<boolean | undefined> {
  const raw = sp.get(name);
  if (raw == null || raw.trim() === "") return { ok: true, value: undefined };
  const v = boolParam(sp, name);
  if (v === undefined) return { ok: false, error: `invalid ${name}: expected true, false, 1, or 0` };
  return { ok: true, value: v };
}

const RECORD_PARAMS = new Set(["tranche", "collection", "agency", "type", "year", "decade", "redacted", "featured", "hosted", "sort", "page"]);
const CLAIM_PARAMS = new Set(["status", "person", "venue", "claimType", "type", "year", "evidenceState", "evidence", "page"]);

export function parseRecordFiltersStrict(sp: URLSearchParams): ParseResult<RecordFilters> {
  for (const k of sp.keys()) {
    if (!RECORD_PARAMS.has(k)) {
      return { ok: false, error: `unknown parameter: ${k}. allowed: ${[...RECORD_PARAMS].join(", ")}` };
    }
  }
  const tranche = strictInt(sp, "tranche", 1, 999);
  if (!tranche.ok) return tranche;
  const year = strictInt(sp, "year", 1900, 2100);
  if (!year.ok) return year;
  const decade = strictInt(sp, "decade", 0, 2100);
  if (!decade.ok) return decade;
  const page = strictInt(sp, "page", 1, 10000);
  if (!page.ok) return page;
  const redacted = strictBool(sp, "redacted");
  if (!redacted.ok) return redacted;
  const featured = strictBool(sp, "featured");
  if (!featured.ok) return featured;
  const hostedMedia = strictBool(sp, "hosted");
  if (!hostedMedia.ok) return hostedMedia;

  const rawSort = sp.get("sort")?.trim();
  if (rawSort && rawSort !== "release" && rawSort !== "incident" && rawSort !== "title") {
    return { ok: false, error: `invalid sort: ${rawSort}. allowed: release, incident, title` };
  }

  return {
    ok: true,
    value: {
      tranche: tranche.value,
      collection: sp.get("collection")?.trim() || undefined,
      agency: sp.get("agency")?.trim() || undefined,
      type: sp.get("type")?.trim() || undefined,
      year: year.value,
      decade: decade.value,
      redacted: redacted.value,
      featured: featured.value,
      hostedMedia: hostedMedia.value,
      sort: (rawSort as RecordFilters["sort"]) || undefined,
      page: page.value ?? 1,
    },
  };
}

export function parseRecordFilters(sp: URLSearchParams): RecordFilters {
  const res = parseRecordFiltersStrict(sp);
  return res.ok ? res.value : { page: 1 };
}

export function parseClaimFiltersStrict(sp: URLSearchParams): ParseResult<ClaimFilters> {
  for (const k of sp.keys()) {
    if (!CLAIM_PARAMS.has(k)) {
      return { ok: false, error: `unknown parameter: ${k}. allowed: ${[...CLAIM_PARAMS].join(", ")}` };
    }
  }
  const rawStatus = sp.get("status")?.trim();
  if (rawStatus && !(rawStatus in VERDICTS)) {
    return { ok: false, error: `invalid status: ${rawStatus}. allowed: ${Object.keys(VERDICTS).join(", ")}` };
  }
  const rawEv = sp.get("evidenceState")?.trim() ?? sp.get("evidence")?.trim();
  if (rawEv && rawEv !== "none" && rawEv !== "contextual_only" && rawEv !== "has_evidence") {
    return { ok: false, error: `invalid evidenceState: ${rawEv}. allowed: has_evidence, contextual_only, none` };
  }
  const rawYear = sp.get("year")?.trim();
  if (rawYear && !/^\d{4}$/.test(rawYear)) {
    return { ok: false, error: `invalid year: ${rawYear}. expected 4-digit year` };
  }
  const page = strictInt(sp, "page", 1, 1000);
  if (!page.ok) return page;

  return {
    ok: true,
    value: {
      status: rawStatus ? (rawStatus as Verdict) : undefined,
      person: sp.get("person")?.trim() || undefined,
      venue: sp.get("venue")?.trim() || undefined,
      claimType: sp.get("claimType")?.trim() ?? sp.get("type")?.trim() ?? undefined,
      year: rawYear || undefined,
      evidenceState: (rawEv as ClaimFilters["evidenceState"]) || undefined,
      page: page.value ?? 1,
    },
  };
}

export function parseClaimFilters(sp: URLSearchParams): ClaimFilters {
  const res = parseClaimFiltersStrict(sp);
  return res.ok ? res.value : { page: 1 };
}

export function parseSearchKind(raw: string | null): SearchKind | undefined {
  if (!raw) return undefined;
  const k = raw.trim() as SearchKind;
  return (SEARCH_KINDS as readonly string[]).includes(k) ? k : undefined;
}

export function splitRoles(roles: string | null | undefined): string[] {
  if (!roles) return [];
  return roles.split(",").map((s) => s.trim()).filter(Boolean);
}

export function resolveThumbnail(base: string, thumb: string | null | undefined): string | null {
  if (!thumb) return null;
  if (/^https?:\/\//i.test(thumb)) return thumb;
  return `${base.replace(/\/+$/, "")}/${thumb.replace(/^\/+/, "")}`;
}

export function stripOuterQuotes(s: string): string {
  return s.trim().replace(/^[“”"']+|[“”"']+$/g, "");
}

export function appliedFilters(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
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
