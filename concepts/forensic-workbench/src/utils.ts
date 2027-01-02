import type {
  MonetizationStatus,
  RecordStratum,
  VerificationStatus,
} from "./types";

export const VERDICT_META: Record<
  VerificationStatus,
  { glyph: string; label: string; short: string; cls: string }
> = {
  corroborated: {
    glyph: "[✓]",
    label: "corroborated",
    short: "corrob",
    cls: "v-corroborated",
  },
  contradicted: {
    glyph: "[✗]",
    label: "contradicted",
    short: "contra",
    cls: "v-contradicted",
  },
  unverified: {
    glyph: "[?]",
    label: "unverified",
    short: "unverif",
    cls: "v-unverified",
  },
  unfalsifiable: {
    glyph: "[~]",
    label: "unfalsifiable",
    short: "unfals",
    cls: "v-unfalsifiable",
  },
};

export const EVIDENCE_REL_META: Record<
  string,
  { glyph: string; label: string; cls: string }
> = {
  supports: { glyph: "[+]", label: "supports", cls: "rel-supports" },
  contradicts: { glyph: "[−]", label: "contradicts", cls: "rel-contradicts" },
  official_finding: { glyph: "[★]", label: "official finding", cls: "rel-official" },
  contextual: { glyph: "[·]", label: "contextual", cls: "rel-contextual" },
};

export const MONETIZATION_META: Record<
  MonetizationStatus,
  { label: string; short: string; cls: string }
> = {
  active_commercial: {
    label: "active commercial",
    short: "COMMERCIAL",
    cls: "mon-commercial",
  },
  nonprofit_salaried: {
    label: "nonprofit salaried",
    short: "NONPROFIT",
    cls: "mon-nonprofit",
  },
  partial_media: {
    label: "partial media",
    short: "MEDIA",
    cls: "mon-media",
  },
  none_found: {
    label: "none found",
    short: "NONE FOUND",
    cls: "mon-none",
  },
};

export const STRATUM_META: Record<
  RecordStratum,
  { label: string; code: string; desc: string }
> = {
  "modern-pursue": {
    label: "Modern PURSUE & AARO",
    code: "S-01",
    desc: "war.gov Tranches T01–T09, AARO case resolutions, congressional hearings & statutes",
  },
  "us-agency-nara": {
    label: "U.S. Agencies & NARA",
    code: "S-02",
    desc: "NARA RG615 / UAP holdings, CIA, DIA AAWSAP, FBI Vault, NSA, OSD FOIA",
  },
  "foreign-gov": {
    label: "Foreign Govts & Parliaments",
    code: "S-03",
    desc: "Chile SEFAA, UK MoD & Hansard, Japan Diet, Italy AM, Canada, NZ, EU, Argentina, Spain",
  },
  "cold-war-bluebook": {
    label: "Cold War Blue Book Stacks",
    code: "S-04",
    desc: "USAF Project Blue Book (1947–1969) — 64.9% of archive, 126,986 page scans",
  },
};

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return "—";
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  if (bytes >= 1e3) return `${(bytes / 1e3).toFixed(0)} KB`;
  return `${bytes} B`;
}

export function formatNum(n: number): string {
  return n.toLocaleString("en-US");
}

export function formatVenue(venue: string): string {
  return venue.replace(/_/g, " ");
}

export function shortHash(sha: string | null | undefined, len = 14): string {
  if (!sha) return "—";
  return sha.length <= len ? sha : `${sha.slice(0, len)}…`;
}

export function mediaUrl(base: string, path: string | null | undefined, page?: number): string | null {
  if (!path) return null;
  const clean = path.replace(/^\/+/, "");
  const suffix = page && page > 1 ? `#page=${page}` : "";
  return `${base}/${clean}${suffix}`;
}

export function dateHygieneDesc(status: string): { badge: string; detail: string; cls: string } {
  switch (status) {
    case "ok":
      return { badge: "DATE:OK", detail: "verified ISO date", cls: "dh-ok" };
    case "pivot_fixed":
      return {
        badge: "DATE:PIVOT_FIXED",
        detail: "1945–1967 century-pivot typo preserved & corrected",
        cls: "dh-warn",
      };
    case "corrected":
      return { badge: "DATE:CORRECTED", detail: "published date typo corrected", cls: "dh-warn" };
    case "partial":
      return { badge: "DATE:PARTIAL", detail: "year or year-month only", cls: "dh-muted" };
    case "document":
      return { badge: "DATE:DOCUMENT", detail: "document date (incident undated)", cls: "dh-muted" };
    case "stated":
      return { badge: "DATE:STATED", detail: "date stated in source metadata", cls: "dh-muted" };
    case "estimated":
      return { badge: "DATE:ESTIMATED", detail: "approximate date from source", cls: "dh-muted" };
    case "free_text":
      return { badge: "DATE:FREE_TEXT", detail: "unparsed text date string", cls: "dh-warn" };
    default:
      return { badge: "DATE:NONE", detail: "no incident date in source", cls: "dh-muted" };
  }
}

export function extractPageRef(text: string | null | undefined): number | null {
  if (!text) return null;
  const m = text.match(/(?:p\.|pp\.|page|#page=)\s*(\d{1,3})/i);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}
