export type Verdict = "corroborated" | "contradicted" | "unverified" | "unfalsifiable";

export type MonetizationStatus =
  | "active_commercial"
  | "nonprofit_salaried"
  | "partial_media"
  | "none_found";

export type StratumId = "cold_war" | "foreign" | "modern_us" | "congress";

export interface EvidenceRow {
  relationship: string;
  sourceKind: string | null;
  sourceTitle: string | null;
  sourceUrl: string | null;
  sourceDate: string | null;
  excerpt: string;
  notes: string;
}

export interface ClaimRecord {
  claimId: string;
  personId: string;
  personName: string;
  claimDate: string | null;
  venue: string | null;
  venueDetail: string | null;
  quoteText: string;
  primarySourceTitle: string | null;
  primarySourceUrl: string | null;
  claimType: string | null;
  status: Verdict;
  verificationNotes: string;
  stats: {
    supports: number;
    contradicts: number;
    official: number;
    contextual: number;
    total: number;
    evidenceState: string;
    statusBasisGap: boolean;
  };
  linkedRecords: string[];
  evidence: EvidenceRow[];
}

export interface CaseItem {
  id: string;
  title: string;
  date: string | null;
  place: string;
  summary: string;
  records: string[];
  findings: Array<{
    findingId: string;
    title: string;
    issuingBody: string | null;
    documentDate: string | null;
  }>;
  hearings: string[];
  breakdownId: string | null;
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
  verdict: "fits_mundane" | "does_not_fit" | "not_enough_data";
  verdict_line: string;
  official: {
    body: string;
    finding: string | null;
    line: string;
  };
  inputs: Array<{ name: string; value: string; kind: string; source: string }>;
  assumptions: string[];
  math: string[];
  results: BreakdownResult[];
  sensitivity: string[];
  comparisons: Array<{ who: string; reading: string; verdict: string }>;
  would_change: string[];
  script: string;
  sources: Array<{ title: string; url: string }>;
  linkedClaims: Array<{
    claimId: string;
    personName: string;
    status: Verdict;
    quoteText: string;
  }>;
}

export interface PublicFiling {
  filing: string;
  entity: string;
  period: string;
  amount: string;
  detail: string;
  source: string;
}

export interface RevenueChannel {
  category: string;
  item: string;
  period: string;
  detail: string;
}

export interface ProseItem {
  title: string;
  summary: string;
  period: string;
  source: string;
}

export interface PersonDossier {
  personId: string;
  name: string;
  affiliation: string;
  roles: string[];
  inAgeOfDisclosure: boolean;
  summary: string;
  lastResearched: string;
  monetizationStatus: MonetizationStatus;
  monetizationSummary: string;
  publicFilingsCount: number;
  publicFilings: PublicFiling[];
  revenueChannels: RevenueChannel[];
  controversiesCount: number;
  controversies: ProseItem[];
  legalCount: number;
  legal: ProseItem[];
  claimsCount: number;
  mix: Record<Verdict, number>;
  hearingsCount: number;
  appearances: Array<{
    hearingId: string;
    date: string;
    title: string;
    sworn: boolean;
  }>;
}

export interface ReleaseTranche {
  tranche: number;
  releaseDate: string;
  recordCount: number;
  typeCounts: Record<string, number>;
  agencyCounts: Record<string, number>;
  hostedBytes: number;
  hostedGb: number;
  hostedMb: number;
  hostedMediaCount: number;
  missingMediaCount: number;
}

export interface AppendixRecord {
  slug: string;
  recordKey: string | null;
  title: string;
  type: string;
  agency: string;
  collection: string;
  collectionLabel: string;
  stratum: StratumId;
  releaseTranche: number | null;
  releaseDate: string | null;
  incidentDate: string | null;
  incidentDatePublished: string | null;
  incidentDateStatus: string | null;
  location: string;
  redacted: boolean;
  featured: boolean;
  description: string;
  officialUrl: string;
  sha256: string;
  hostedUrl: string;
  mediaBytes: number;
  mediaStatus: string;
}

export interface TdpData {
  meta: {
    builtAt: string;
    sourceDbSha256: string;
    latestTranche: number;
    latestReleaseDate: string;
    recordsCount: number;
    pursueRecordsCount: number;
    pursueHostedGb: number;
    hostedMediaCount: number;
    hostedMediaBytes: number;
    hostedMediaGb: number;
    externalMediaCount: number;
    missingMediaCount: number;
    mediaPagesCount: number;
    recordLinksCount: number;
    claimsCount: number;
    claimEvidenceCount: number;
    claimsLinkedToRecords: number;
    recordsLinkedToClaims: number;
    claimRecordJoins: number;
    peopleCount: number;
    peopleWithClaimsCount: number;
    casesCount: number;
    breakdownsCount: number;
    hearingsCount: number;
    hearingAppearancesCount: number;
    officialFindingsCount: number;
    releasesCount: number;
    collectionsCount: number;
    distinctAgenciesCount: number;
    xSourcesCount: number;
    redactedCount: number;
    featuredCount: number;
    pivotFixedCount: number;
    searchFtsCount: number;
    typeCounts: Record<string, number>;
    dateStatusCounts: Record<string, number>;
  };
  claimsSummary: {
    verdictCounts: Record<Verdict, number>;
    evidenceStateCounts: Record<string, number>;
    statusBasisGapCount: number;
    venueCounts: Array<{ venue: string; count: number }>;
    evidenceRelationshipCounts: Record<string, number>;
    statusBasisGapClaim: ClaimRecord;
    footnotes: ClaimRecord[];
  };
  claims: ClaimRecord[];
  cases: CaseItem[];
  breakdowns: BreakdownItem[];
  prosopography: {
    monetizationCounts: Record<MonetizationStatus, number>;
    filingsPeopleCount: number;
    controversiesPeopleCount: number;
    legalPeopleCount: number;
    people: PersonDossier[];
  };
  corpus: {
    decades: Array<{ decade: number; n: number }>;
    undated: number;
    collections: Array<{ slug: string; label: string; count: number; stratum: StratumId }>;
    strata: Array<{
      id: StratumId;
      label: string;
      note: string;
      count: number;
      collections: Array<{ slug: string; label: string; count: number; stratum: StratumId }>;
    }>;
    releases: ReleaseTranche[];
    hearings: Array<{
      hearingId: string;
      date: string;
      body: string;
      title: string;
      officialPageUrl: string;
      transcriptUrl: string;
      witnesses: Array<{ name: string; sworn: boolean }>;
    }>;
    findings: Array<{
      findingId: string;
      title: string;
      issuingBody: string | null;
      documentDate: string | null;
      documentType: string | null;
      summary: string;
      recordSlug: string | null;
      sourceUrl: string | null;
    }>;
  };
  appendixRecords: AppendixRecord[];
  recordNoteD001: {
    slug: string;
    date: string;
    paragraphs: Array<{ heading: string | null; text: string; dim: boolean }>;
  };
  releaseWatchSources: Array<{ id: string; name: string }>;
  protocol: {
    apiSamples: Record<
      string,
      {
        endpoint: string;
        status: "live" | "proposed";
        payload: unknown;
      }
    >;
    rssSampleItems: Array<{
      title: string;
      link: string;
      guid: string;
      category: string;
      pubDate: string;
      description: string;
    }>;
    llmsTxt: string;
    mcpTools: Array<{
      name: string;
      description: string;
      inputSchema: {
        type: string;
        properties?: Record<string, { type?: string; description?: string; enum?: string[]; default?: unknown }>;
        required?: string[];
      };
    }>;
  };
}
