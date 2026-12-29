import type { BreakdownVerdictKey, MonetizationStatus, StratumId, VerdictKey } from "./types";

const UNITS = ["B", "KB", "MB", "GB", "TB"];

export function formatBytes(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  let v = n;
  let i = 0;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  return `${i === 0 ? v : v.toFixed(v < 10 ? 2 : 1)} ${UNITS[i]}`;
}

export function formatCount(n: number): string {
  return n.toLocaleString("en-US");
}

export function pct(part: number, whole: number): string {
  if (!whole) return "0.0%";
  return `${((part / whole) * 100).toFixed(1)}%`;
}

export function shortSha(sha: string | null | undefined, len = 12): string {
  if (!sha) return "catalogue-only";
  return sha.slice(0, len);
}

export function personInitials(name: string): string {
  const parts = name
    .replace(/['"().]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const VERDICT_META: Record<
  VerdictKey,
  { glyph: string; label: string; greek: string; definition: string; tone: string }
> = {
  corroborated: {
    glyph: "[✓]",
    label: "Corroborated",
    greek: "Βεβαιωμένον",
    definition: "Independent primary evidence supports the specific claim.",
    tone: "verdigris",
  },
  contradicted: {
    glyph: "[✗]",
    label: "Contradicted",
    greek: "Ἀντιλεγόμενον",
    definition: "Primary evidence or an official finding conflicts with the claim.",
    tone: "cinnabar",
  },
  unverified: {
    glyph: "[?]",
    label: "Unverified",
    greek: "Ἀμάρτυρον",
    definition: "Insufficient public evidence on file to test the claim.",
    tone: "stone",
  },
  unfalsifiable: {
    glyph: "[~]",
    label: "Unfalsifiable",
    greek: "Ἀνέλεγκτον",
    definition: "Framed so that public evidence cannot test or refute it.",
    tone: "ochre",
  },
};

export const BREAKDOWN_VERDICT_META: Record<
  BreakdownVerdictKey,
  { glyph: string; label: string; definition: string; tone: string }
> = {
  fits_mundane: {
    glyph: "[o]",
    label: "Fits a mundane object",
    definition: "Measured inputs fit an ordinary object or optical effect; identity may remain unknown.",
    tone: "verdigris",
  },
  does_not_fit: {
    glyph: "[!]",
    label: "Does not fit mundane bounds",
    definition: "No ordinary object fits the measured inputs within their error bars.",
    tone: "cinnabar",
  },
  not_enough_data: {
    glyph: "[ ]",
    label: "Not enough data (Aporia)",
    definition: "Decisive physical inputs — such as range or pod roll — are absent from the video and record.",
    tone: "ochre",
  },
};

export const MONETIZATION_META: Record<
  MonetizationStatus,
  { label: string; short: string; tone: string }
> = {
  active_commercial: { label: "Active Commercial Ventures", short: "Commercial", tone: "ochre" },
  partial_media: { label: "Media & Publishing", short: "Media / Books", tone: "verdigris-dim" },
  nonprofit_salaried: { label: "Nonprofit / Organizational", short: "Nonprofit", tone: "verdigris" },
  none_found: { label: "No Commercial Activity Found", short: "None found", tone: "stone" },
};

export const STRATUM_META: Record<
  StratumId,
  { numeral: string; short: string; greek: string; desc: string }
> = {
  modern_us: {
    numeral: "I",
    short: "Modern U.S. Disclosure",
    greek: "Νεώτερα Ἀρχεῖα",
    desc: "PURSUE T01–T09 (war.gov), AARO resolutions, 2020 Navy videos, congressional transcripts & NDAA statutes.",
  },
  foreign_parliaments: {
    numeral: "II",
    short: "Foreign Parliaments & Ministries",
    greek: "Ξένα Ἀρχεῖα",
    desc: "13+ nations: Chile SEFAA, UK MoD & Hansard, Japan National Diet, EU Parliament, Bundestag, Archives NZ, Canada, Italy, Spain.",
  },
  cold_war_us: {
    numeral: "III",
    short: "U.S. Historical & Agency Vaults",
    greek: "Παλαιὰ Ἀρχεῖα",
    desc: "NARA UAP catalogue & RG 615, CIA FOIA reading room, DIA AAWSAP/AATIP, FBI Vault, and NSA releases.",
  },
  bluebook: {
    numeral: "IV",
    short: "Project Blue Book Stacks",
    greek: "Μικροφίλμ 1947–1969",
    desc: "10,749 USAF case files (64.9% of the entire archive) reconstructed from 126,986 NARA Record Group 341 scans.",
  },
};

export const VENUE_LABELS: Record<string, string> = {
  congressional_testimony: "Congressional Testimony",
  hearing_qa: "Hearing Q&A",
  interview: "Interview",
  article: "Article / Press",
  documentary: "Documentary",
  written_statement: "Written Statement",
  speech: "Speech / Talk",
  book: "Book",
  x_post: "X / Social Post",
};

export const EVIDENCE_REL_META: Record<string, { label: string; glyph: string; tone: string }> = {
  supports: { label: "Supports", glyph: "+", tone: "verdigris" },
  contradicts: { label: "Contradicts", glyph: "−", tone: "cinnabar" },
  official_finding: { label: "Official Finding", glyph: "§", tone: "ochre" },
  contextual: { label: "Context", glyph: "·", tone: "stone" },
};

export function formatRecordDate(r: {
  incidentDate: string | null;
  incidentDatePublished: string | null;
  incidentYear: number | null;
  incidentDateStatus: string;
}): { short: string; note: string | null } {
  switch (r.incidentDateStatus) {
    case "pivot_fixed":
      return {
        short: `${r.incidentDate ?? r.incidentYear} *`,
        note: `Century-pivot correction: published as ${r.incidentDatePublished ?? "20xx"}, corrected to ${r.incidentYear}.`,
      };
    case "corrected":
      return {
        short: `${r.incidentDate ?? r.incidentYear} *`,
        note: `Hand-corrected date: published as ${r.incidentDatePublished}, contradicted by record text.`,
      };
    case "document":
      return {
        short: `${r.incidentDate ?? r.incidentYear} doc`,
        note: "Dated by when the document was written, not an incident date.",
      };
    case "estimated":
      return {
        short: `c. ${r.incidentYear}`,
        note: `Estimated from adjacent NARA chronological Blue Book files (${r.incidentYear}).`,
      };
    case "stated":
      return {
        short: r.incidentDate ?? "—",
        note: "Taken from record title or description; omitted in published metadata.",
      };
    case "none":
      return { short: "undated", note: null };
    default:
      return { short: r.incidentDate ?? (r.incidentYear ? String(r.incidentYear) : "—"), note: null };
  }
}

export function safeHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}
