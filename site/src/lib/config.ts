export const SITE_NAME = "the disclosure problem";
export const SITE_DESCRIPTION =
  "A tracker for U.S. government UAP releases, with primary records and a claims board checked against evidence.";

// Required before the launch gate: AI summaries auto-publish and must carry a working error-report link.
export const REPORT_ERROR_URL: string | null = null;

export const VERDICTS = {
  corroborated: { glyph: "[✓]", label: "corroborated", definition: "Independent primary evidence supports the specific claim." },
  contradicted: { glyph: "[✗]", label: "contradicted", definition: "Primary evidence or an official finding conflicts with the claim." },
  unverified: { glyph: "[?]", label: "unverified", definition: "Insufficient public evidence to test the claim." },
  unfalsifiable: { glyph: "[~]", label: "unfalsifiable", definition: "Framed so that public evidence cannot test it." },
} as const;

export type Verdict = keyof typeof VERDICTS;

export const EVIDENCE_LABELS: Record<string, string> = {
  has_evidence: "has evidence rows",
  contextual_only: "context only",
  none: "no evidence rows yet",
};

export const NAV = [
  { href: "/releases", label: "releases" },
  { href: "/records", label: "records" },
  { href: "/videos", label: "videos" },
  { href: "/claims", label: "claims" },
  { href: "/people", label: "people" },
  { href: "/hearings", label: "hearings" },
  { href: "/findings", label: "findings" },
  { href: "/about/method", label: "method" },
] as const;

// Official releases archived alongside the PURSUE tranches. Records in a collection have no tranche.
export const COLLECTIONS: Record<string, { label: string; short: string }> = {
  "navy-2020": { label: "2020 Navy videos (Department of Defense, April 27, 2020)", short: "navy 2020" },
  foia: { label: "FOIA releases (Defense Department records released to requesters)", short: "foia" },
  "outside-official": { label: "Footage published outside official channels (not a government release)", short: "unofficial" },
  "nara-rg615": { label: "National Archives UAP Records Collection (Record Group 615)", short: "nara rg 615" },
};
