export type WorkspaceMode = "claims" | "cases" | "documents" | "incentives";

export type VerificationStatus =
  | "corroborated"
  | "contradicted"
  | "unverified"
  | "unfalsifiable";

export type EvidenceState = "has_evidence" | "contextual_only" | "none";

export type RecordStratum =
  | "modern-pursue"
  | "us-agency-nara"
  | "foreign-gov"
  | "cold-war-bluebook";

export type MonetizationStatus =
  | "active_commercial"
  | "nonprofit_salaried"
  | "partial_media"
  | "none_found";

export interface ClaimEvidence {
  id: number;
  claim_id: string;
  relationship: "supports" | "contradicts" | "contextual" | "official_finding" | string;
  source_kind: string | null;
  source_title: string | null;
  source_url: string;
  source_date: string | null;
  excerpt: string | null;
  notes: string | null;
}

export interface ClaimItem {
  claim_id: string;
  person_id: string;
  person_name: string;
  claim_date: string | null;
  venue: string;
  venue_detail: string | null;
  quote_text: string;
  quote_type: string;
  primary_source_url: string;
  primary_source_title: string | null;
  claim_type: string | null;
  verification_status: VerificationStatus;
  verification_notes: string | null;
  n_supports: number;
  n_contradicts: number;
  n_official: number;
  n_contextual: number;
  n_total: number;
  evidence_state: EvidenceState;
  status_basis_gap: boolean;
  evidence: ClaimEvidence[];
  record_slugs: string[];
  breakdown_id: string | null;
}

export interface PublicFiling {
  filing?: string;
  entity?: string;
  period?: string;
  amount?: string;
  detail?: string;
  source?: string;
}

export interface PersonItem {
  person_id: string;
  name: string;
  roles: string;
  affiliation: string | null;
  x_handle: string | null;
  primary_source_url: string;
  in_age_of_disclosure: boolean;
  portrait: string | null;
  summary: string;
  lastResearched: string | null;
  career: Array<{ date?: string; text?: string; notes?: string }>;
  education: Array<{ label?: string; confidence?: string }>;
  monetization: {
    status: MonetizationStatus;
    summary: string;
    publicFilings: PublicFiling[];
    revenueChannels: Array<string | { channel?: string; detail?: string; label?: string }>;
    notes: string;
  };
  controversies: Array<{ title?: string | null; detail?: string; source?: string }>;
  legal: Array<{ case?: string; detail?: string; source?: string }>;
  claimCounts: {
    corroborated: number;
    contradicted: number;
    unverified: number;
    unfalsifiable: number;
    total: number;
  };
  hearingCount: number;
}

export interface CaseItem {
  id: string;
  title: string;
  date: string | null;
  place: string;
  summary: string;
  records: string[];
  findings: string[];
  hearings: string[];
  breakdown_id: string | null;
}

export interface BreakdownResult {
  label: string;
  unit: string;
  value: number | null;
  low: number;
  high: number;
  axis: [number, number];
}

export interface BreakdownItem {
  id: string;
  case: string;
  records: string[];
  claims: string[];
  title: string;
  analysed: string;
  verdict: string;
  verdict_line: string;
  official: {
    body: string;
    finding: string | null;
    line: string;
  };
  inputs: Array<{
    name: string;
    value: string;
    kind: string;
    source: string;
  }>;
  assumptions: string[];
  math: string[];
  results: BreakdownResult[];
  sensitivity: string[];
  comparisons: Array<{
    who: string;
    reading: string;
    verdict: string;
  }>;
  would_change: string[];
  script: string;
  sources: Array<{ title: string; url: string }>;
}

export interface FindingItem {
  finding_id: string;
  title: string;
  issuing_body: string | null;
  document_date: string | null;
  source_url: string;
  document_type: string | null;
  summary: string | null;
  record_slug: string | null;
  notes: string | null;
}

export interface HearingAppearance {
  hearing_id: string;
  person_id: string;
  name: string;
  sworn: number | null;
  role: string | null;
  opening_statement_url: string | null;
}

export interface HearingItem {
  hearing_id: string;
  hearing_date: string;
  body: string | null;
  title: string | null;
  hearing_type: string | null;
  official_page_url: string | null;
  transcript_url: string | null;
  video_url: string | null;
  notes: string | null;
  appearances: HearingAppearance[];
}

export interface RecordLink {
  from_slug: string;
  to_slug: string;
  relation: string;
  assessment: string | null;
  to_title: string;
  to_type: string | null;
  to_agency: string | null;
}

export interface MediaPageSample {
  media_id: number;
  page: number;
  url: string;
  bytes: number | null;
  sha256: string | null;
  note: string | null;
}

export interface RecordItem {
  slug: string;
  record_key: string | null;
  title: string;
  type: string | null;
  agency: string | null;
  collection: string | null;
  release_tranche: number | null;
  release_date: string | null;
  incident_date: string | null;
  incident_date_published: string | null;
  incident_year: number | null;
  incident_date_status: string;
  location: string | null;
  redacted: boolean;
  featured: boolean;
  description: string;
  official_url: string | null;
  thumbnail_url: string | null;
  stratum: RecordStratum;
  media: {
    kind: string;
    mime: string | null;
    bytes: number | null;
    sha256: string | null;
    path: string | null;
    status: string;
    duration_s: number | null;
  } | null;
  pdf_pages: number | null;
  text_excerpt: string | null;
  text_source: string | null;
  text_engine: string | null;
  ocr_noise: {
    weirdCharPct: number;
    garbledTokenPct: number;
    grade: "high_noise" | "moderate_noise" | "clean_text";
    sampleChars: number;
  } | null;
  media_pages_count: number;
  media_pages_sample: MediaPageSample[];
  links: RecordLink[];
  claim_ids: string[];
  has_editorial_note: boolean;
}

export interface RecordNoteData {
  slug: string;
  date: string;
  paragraphs: Array<{
    heading: string | null;
    text: string;
    dim: boolean;
    links: Array<{ href: string; label: string }>;
  }>;
}

export interface TdpDataset {
  meta: {
    mediaBaseUrl: string;
    siteUrl: string;
    sourceDbSha256: string;
    counts: {
      records: number;
      recordsSampled: number;
      media: number;
      hostedMedia: number;
      hostedMediaBytes: number;
      mediaPages: number;
      multiScanPdfs: number;
      recordLinks: number;
      recordLinkPairs: number;
      claims: number;
      claimEvidence: number;
      claimRecords: number;
      people: number;
      cases: number;
      breakdowns: number;
      hearings: number;
      hearingAppearances: number;
      officialFindings: number;
      releases: number;
      statusBasisGap: number;
    };
    dateHygiene: Record<string, number>;
    evidenceState: Record<string, number>;
    strataTotals: Record<RecordStratum, number>;
    strataSampled: Record<RecordStratum, number>;
    decades: Record<string, number>;
    types: Record<string, number>;
    topCollections: Array<[string, number]>;
    releases: Array<{
      tranche: number;
      release_date: string | null;
      record_count: number;
      hosted_media_bytes: number;
      hosted_media_count: number;
      missing_media_count: number;
    }>;
  };
  claims: ClaimItem[];
  people: PersonItem[];
  cases: CaseItem[];
  breakdowns: BreakdownItem[];
  findings: FindingItem[];
  hearings: HearingItem[];
  records: RecordItem[];
  recordNotes: Record<string, RecordNoteData>;
}
