export type RoomId = "frontispiece" | "phainomena" | "testimonia" | "archiva";

export type VerdictKey = "corroborated" | "contradicted" | "unverified" | "unfalsifiable";
export type BreakdownVerdictKey = "fits_mundane" | "does_not_fit" | "not_enough_data";
export type MonetizationStatus = "active_commercial" | "partial_media" | "nonprofit_salaried" | "none_found";
export type StratumId = "modern_us" | "foreign_parliaments" | "cold_war_us" | "bluebook";

export interface TdpMeta {
  sourceDbSha256: string;
  builtAt: string;
  latestReleaseDate: string;
  totalRecords: number;
  specimenRecordCount: number;
  specimenNote: string;
  hostedFiles: number;
  hostedBytes: number;
  mediaPages: number;
  recordLinks: number;
  distinctAgencies: number;
  collectionCount: number;
  redactedCount: number;
  featuredCount: number;
  totalClaims: number;
  totalClaimEvidence: number;
  totalClaimRecords: number;
  distinctCitedRecords: number;
  claimsWithRecords: number;
  totalPeople: number;
  portraitCount: number;
  totalHearings: number;
  totalAppearances: number;
  totalFindings: number;
  totalXSources: number;
  verdictCounts: Record<VerdictKey, number>;
  evidenceStateCounts: Record<string, number>;
  statusBasisGap: number;
  evidenceRelationshipCounts: Record<string, number>;
  venueCounts: { venue: string; count: number }[];
  typeCounts: { type: string; count: number }[];
  dateHygiene: Record<string, number>;
  monetizationCounts: Record<MonetizationStatus, number>;
  peopleWithFilings: number;
  peopleWithControversies: number;
  peopleWithLegal: number;
}

export interface StratifiedDecade {
  decade: number;
  modern_us: number;
  foreign_parliaments: number;
  cold_war_us: number;
  bluebook: number;
  total: number;
}

export interface StratumSummary {
  id: StratumId;
  label: string;
  recordCount: number;
  hostedCount: number;
  hostedBytes: number;
  collectionCount: number;
}

export interface CollectionItem {
  id: string;
  label: string;
  short: string;
  stratum: StratumId;
  recordCount: number;
  hostedCount: number;
  hostedBytes: number;
}

export interface ReleaseTranche {
  tranche: number;
  releaseDate: string;
  recordCount: number;
  hostedMediaBytes: number;
  hostedMediaCount: number;
  missingMediaCount: number;
  typeCounts: Record<string, number>;
}

export interface RecordLinkItem {
  toSlug: string;
  toTitle: string | null;
  relation: string;
  assessment: string | null;
}

export interface SpecimenRecord {
  slug: string;
  recordIdRaw: string | null;
  title: string;
  type: string | null;
  agency: string | null;
  collection: string;
  collectionLabel: string;
  collectionShort: string;
  stratum: StratumId;
  releaseTranche: number | null;
  releaseDate: string | null;
  incidentDate: string | null;
  incidentDatePublished: string | null;
  incidentYear: number | null;
  incidentDateStatus: string;
  location: string | null;
  redacted: boolean;
  featured: boolean;
  description: string | null;
  officialUrl: string | null;
  sha256: string | null;
  bytes: number | null;
  mediaKind: string | null;
  mediaStatus: string | null;
  filename: string | null;
  durationS: number | null;
  pageCount: number | null;
  textExcerpt: string | null;
  linkedClaimCount: number;
  links: RecordLinkItem[];
}

export interface FindingItem {
  findingId: string;
  title: string;
  issuingBody: string | null;
  documentDate: string | null;
  sourceUrl: string;
  documentType: string | null;
  summary: string | null;
  recordSlug: string | null;
}

export interface CaseRecordDetail {
  slug: string;
  title: string;
  type: string | null;
  agency: string | null;
  sha256: string | null;
  bytes: number | null;
  mediaKind: string | null;
  mediaStatus: string | null;
  officialUrl: string | null;
  links: RecordLinkItem[];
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
  breakdownId: string | null;
  recordDetails: CaseRecordDetail[];
  findingDetails: FindingItem[];
}

export interface BreakdownInput {
  name: string;
  value: string;
  kind: string;
  source: string;
}

export interface BreakdownResult {
  label: string;
  unit: string;
  value: number | null;
  low: number;
  high: number;
  axis: [number, number];
}

export interface BreakdownComparison {
  who: string;
  reading: string;
  verdict: string;
}

export interface BreakdownLinkedClaim {
  claimId: string;
  personId: string;
  personName: string;
  claimDate: string | null;
  verificationStatus: VerdictKey;
  quoteText: string;
}

export interface BreakdownItem {
  id: string;
  case: string;
  records: string[];
  claims: string[];
  title: string;
  analysed: string;
  verdict: BreakdownVerdictKey;
  verdict_line: string;
  official: {
    body: string;
    finding: string | null;
    line: string;
  };
  inputs: BreakdownInput[];
  assumptions: string[];
  math: string[];
  results: BreakdownResult[];
  sensitivity: string[];
  comparisons: BreakdownComparison[];
  would_change: string[];
  script: string;
  sources: { title: string; url: string }[];
  linkedClaims: BreakdownLinkedClaim[];
}

export interface PublicFiling {
  filing: string;
  entity: string;
  period: string;
  amount: string;
  detail: string;
  source: string | null;
}

export interface RevenueChannel {
  category: string;
  item: string;
  period: string;
  detail: string;
  source: string | null;
}

export interface PersonItem {
  personId: string;
  name: string;
  affiliation: string | null;
  roles: string[];
  xHandle: string | null;
  website: string | null;
  primarySourceUrl: string;
  inAgeOfDisclosure: boolean;
  summary: string | null;
  lastResearched: string | null;
  spriteIndex: number | null;
  verdicts: {
    corroborated: number;
    contradicted: number;
    unverified: number;
    unfalsifiable: number;
    total: number;
  };
  appearances: {
    hearingId: string;
    hearingDate: string;
    hearingTitle: string | null;
    sworn: boolean | null;
    role: string | null;
  }[];
  career: { date: string; text: string; notes: string | null }[];
  keyWorks: { year: string; title: string; kind: string | null }[];
  monetization: {
    status: MonetizationStatus;
    summary: string | null;
    notes: string | null;
    publicFilings: PublicFiling[];
    revenueChannels: RevenueChannel[];
  };
  controversies: { title: string | null; detail: string; source: string | null }[];
  legal: { case: string; detail: string; source: string | null }[];
}

export interface ClaimEvidenceItem {
  id: number;
  relationship: string;
  sourceKind: string | null;
  sourceTitle: string | null;
  sourceUrl: string;
  sourceDate: string | null;
  excerpt: string | null;
  notes: string | null;
}

export interface ClaimItem {
  claimId: string;
  personId: string;
  personName: string;
  claimDate: string | null;
  venue: string;
  venueDetail: string | null;
  quoteText: string;
  quoteType: string;
  primarySourceUrl: string;
  primarySourceTitle: string | null;
  claimType: string | null;
  verificationStatus: VerdictKey;
  verificationNotes: string | null;
  evidenceState: string;
  statusBasisGap: boolean;
  evidenceCounts: {
    supports: number;
    contradicts: number;
    official: number;
    contextual: number;
    total: number;
  };
  evidence: ClaimEvidenceItem[];
  linkedRecords: { slug: string; title: string }[];
}

export interface HearingAppearance {
  personId: string;
  personName: string;
  sworn: boolean | null;
  role: string | null;
  openingStatementUrl: string | null;
  truthInTestimonyUrl: string | null;
  notes: string | null;
}

export interface HearingItem {
  hearingId: string;
  hearingDate: string;
  body: string | null;
  title: string | null;
  hearingType: string | null;
  officialPageUrl: string | null;
  transcriptUrl: string | null;
  videoUrl: string | null;
  notes: string | null;
  appearances: HearingAppearance[];
}

export interface ScholiumParagraph {
  heading: string | null;
  text: string;
  dim: boolean;
  links: { href: string; label: string }[];
}

export interface ScholiumItem {
  slug: string;
  date: string;
  paragraphs: ScholiumParagraph[];
  record: SpecimenRecord | null;
}

export interface TdpData {
  meta: TdpMeta;
  decades: StratifiedDecade[];
  undatedByStratum: {
    modern_us: number;
    foreign_parliaments: number;
    cold_war_us: number;
    bluebook: number;
    total: number;
  };
  strata: StratumSummary[];
  collections: CollectionItem[];
  releases: ReleaseTranche[];
  cases: CaseItem[];
  breakdowns: BreakdownItem[];
  people: PersonItem[];
  claims: ClaimItem[];
  hearings: HearingItem[];
  findings: FindingItem[];
  scholia: ScholiumItem[];
  specimenRecords: SpecimenRecord[];
}
