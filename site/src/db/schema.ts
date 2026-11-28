// Mirrors src/db/migrations/0001_init.sql, which is the DDL of record (prepare_site_data.py reads it).
// search_fts is an FTS5 virtual table and is queried with raw SQL in src/lib/queries/search.ts.
import { integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const records = sqliteTable("records", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  recordKey: text("record_key"),
  recordIdRaw: text("record_id_raw"),
  title: text("title").notNull(),
  type: text("type"),
  agency: text("agency"),
  releaseTranche: integer("release_tranche"),
  releaseDate: text("release_date"),
  incidentDatePublished: text("incident_date_published"),
  incidentDate: text("incident_date"),
  incidentYear: integer("incident_year"),
  incidentDateStatus: text("incident_date_status", {
    enum: ["ok", "pivot_fixed", "corrected", "partial", "free_text", "stated", "document", "estimated", "none"],
  }).notNull(),
  location: text("location"),
  redacted: integer("redacted").notNull(),
  featured: integer("featured").notNull(),
  description: text("description"),
  officialUrl: text("official_url"),
  thumbnailUrl: text("thumbnail_url"),
  imageAlt: text("image_alt"),
  virin: text("virin"),
  dvidsId: text("dvids_id"),
  videoTitle: text("video_title"),
  pdfPairing: text("pdf_pairing"),
  videoPairing: text("video_pairing"),
  collection: text("collection"),
});

export const media = sqliteTable("media", {
  id: integer("id").primaryKey(),
  mediaKey: text("media_key").notNull(),
  filename: text("filename").notNull(),
  tranche: integer("tranche"),
  kind: text("kind", { enum: ["video", "audio_video", "image", "pdf", "text"] }).notNull(),
  mime: text("mime"),
  bytes: integer("bytes"),
  sha256: text("sha256"),
  path: text("path"),
  githubReleaseUrl: text("github_release_url"),
  officialUrl: text("official_url"),
  sourceKind: text("source_kind"),
  status: text("status", { enum: ["hosted", "missing", "external"] }).notNull(),
  notes: text("notes"),
  durationS: real("duration_s"),
});

export const recordLinks = sqliteTable(
  "record_links",
  {
    fromSlug: text("from_slug").notNull(),
    toSlug: text("to_slug").notNull(),
    relation: text("relation").notNull(),
    // AARO's own conclusion, set on a link from a video to the AARO report that analyses it.
    assessment: text("assessment"),
  },
  (t) => [primaryKey({ columns: [t.fromSlug, t.toSlug] })],
);

export const mediaPages = sqliteTable(
  "media_pages",
  {
    mediaId: integer("media_id").notNull(),
    page: integer("page").notNull(),
    url: text("url").notNull(),
    bytes: integer("bytes"),
    sha256: text("sha256"),
    note: text("note"),
  },
  (t) => [primaryKey({ columns: [t.mediaId, t.page] })],
);

export const recordMedia = sqliteTable(
  "record_media",
  {
    recordId: integer("record_id").notNull(),
    mediaId: integer("media_id").notNull(),
    role: text("role", { enum: ["primary", "variant"] }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.recordId, t.mediaId] })],
);

export const documents = sqliteTable("documents", {
  id: integer("id").primaryKey(),
  filename: text("filename").notNull(),
  releaseBundle: text("release_bundle"),
  bytes: integer("bytes"),
  sha256: text("sha256"),
  pdfPages: integer("pdf_pages"),
  hasText: integer("has_text").notNull(),
  textExcerpt: text("text_excerpt"),
});

export const recordDocuments = sqliteTable(
  "record_documents",
  {
    recordPk: integer("record_pk").notNull(),
    documentId: integer("document_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.recordPk, t.documentId] })],
);

export const dvids = sqliteTable("dvids", {
  id: text("id").primaryKey(),
  title: text("title"),
  description: text("description"),
  date: text("date"),
  datePublished: text("date_published"),
  duration: real("duration"),
  url: text("url"),
  mp4Url: text("mp4_url"),
  mp4Bytes: integer("mp4_bytes"),
  thumbnail: text("thumbnail"),
  keywords: text("keywords"),
});

export const people = sqliteTable("people", {
  personId: text("person_id").primaryKey(),
  name: text("name").notNull(),
  aliases: text("aliases"),
  roles: text("roles").notNull(),
  affiliation: text("affiliation"),
  xHandle: text("x_handle"),
  primarySourceUrl: text("primary_source_url").notNull(),
  inAgeOfDisclosure: integer("in_age_of_disclosure").notNull(),
  notes: text("notes"),
  addedAt: text("added_at"),
});

export const hearings = sqliteTable("hearings", {
  hearingId: text("hearing_id").primaryKey(),
  hearingDate: text("hearing_date").notNull(),
  body: text("body"),
  title: text("title"),
  hearingType: text("hearing_type"),
  officialPageUrl: text("official_page_url"),
  transcriptUrl: text("transcript_url"),
  videoUrl: text("video_url"),
  notes: text("notes"),
  addedAt: text("added_at"),
});

export const hearingAppearances = sqliteTable("hearing_appearances", {
  id: integer("id").primaryKey(),
  hearingId: text("hearing_id").notNull(),
  personId: text("person_id").notNull(),
  sworn: integer("sworn"),
  role: text("role"),
  openingStatementUrl: text("opening_statement_url"),
  truthInTestimonyUrl: text("truth_in_testimony_url"),
  notes: text("notes"),
});

export const officialFindings = sqliteTable("official_findings", {
  findingId: text("finding_id").primaryKey(),
  title: text("title").notNull(),
  issuingBody: text("issuing_body"),
  documentDate: text("document_date"),
  sourceUrl: text("source_url").notNull(),
  documentType: text("document_type"),
  summary: text("summary"),
  relatedExisting: text("related_existing"),
  recordSlug: text("record_slug"),
  notes: text("notes"),
  addedAt: text("added_at"),
});

export const agencyReports = sqliteTable("agency_reports", {
  id: integer("id").primaryKey(),
  title: text("title"),
  agency: text("agency"),
  url: text("url"),
  bytes: integer("bytes"),
  sha256: text("sha256"),
  pdfPages: integer("pdf_pages"),
  textExcerpt: text("text_excerpt"),
  fetchedAt: text("fetched_at"),
});

export const aaroDocuments = sqliteTable("aaro_documents", {
  id: integer("id").primaryKey(),
  title: text("title"),
  url: text("url"),
  area: text("area"),
  bytes: integer("bytes"),
  sha256: text("sha256"),
  pdfPages: integer("pdf_pages"),
  textExcerpt: text("text_excerpt"),
  fetchedAt: text("fetched_at"),
});

export const claims = sqliteTable("claims", {
  claimId: text("claim_id").primaryKey(),
  personId: text("person_id").notNull(),
  claimDate: text("claim_date"),
  venue: text("venue").notNull(),
  venueDetail: text("venue_detail"),
  quoteText: text("quote_text").notNull(),
  quoteType: text("quote_type").notNull(),
  primarySourceUrl: text("primary_source_url").notNull(),
  primarySourceTitle: text("primary_source_title"),
  claimType: text("claim_type"),
  verificationStatus: text("verification_status").notNull(),
  verificationNotes: text("verification_notes"),
  relatedRecordIds: text("related_record_ids"),
  ingestedAt: text("ingested_at"),
});

export const claimEvidence = sqliteTable("claim_evidence", {
  id: integer("id").primaryKey(),
  claimId: text("claim_id").notNull(),
  relationship: text("relationship").notNull(),
  sourceKind: text("source_kind"),
  sourceTitle: text("source_title"),
  sourceUrl: text("source_url").notNull(),
  sourceDate: text("source_date"),
  excerpt: text("excerpt"),
  notes: text("notes"),
  addedAt: text("added_at"),
});

export const claimStats = sqliteTable("claim_stats", {
  claimId: text("claim_id").primaryKey(),
  nSupports: integer("n_supports").notNull(),
  nContradicts: integer("n_contradicts").notNull(),
  nOfficial: integer("n_official").notNull(),
  nContextual: integer("n_contextual").notNull(),
  nTotal: integer("n_total").notNull(),
  evidenceState: text("evidence_state", { enum: ["none", "contextual_only", "has_evidence"] }).notNull(),
  statusBasisGap: integer("status_basis_gap").notNull(),
});

export const claimRecords = sqliteTable(
  "claim_records",
  {
    claimId: text("claim_id").notNull(),
    recordSlug: text("record_slug").notNull(),
  },
  (t) => [primaryKey({ columns: [t.claimId, t.recordSlug] })],
);

export const xSources = sqliteTable("x_sources", {
  postId: text("post_id").primaryKey(),
  postUrl: text("post_url").notNull(),
  authorUsername: text("author_username"),
  authorId: text("author_id"),
  authorName: text("author_name"),
  authorType: text("author_type"),
  authorAffiliation: text("author_affiliation"),
  createdAt: text("created_at"),
  text: text("text"),
  lang: text("lang"),
  conversationId: text("conversation_id"),
  referencedPostIds: text("referenced_post_ids"),
  publicMetricsJson: text("public_metrics_json"),
  hasMedia: integer("has_media"),
  archiveUrl: text("archive_url"),
  capturedAt: text("captured_at"),
  notes: text("notes"),
});

export const summaries = sqliteTable(
  "summaries",
  {
    subjectType: text("subject_type").notNull(),
    subjectId: text("subject_id").notNull(),
    summary: text("summary").notNull(),
    model: text("model").notNull(),
    generatedAt: text("generated_at").notNull(),
    sourceHash: text("source_hash").notNull(),
    scope: text("scope").notNull(),
    status: text("status").notNull(),
  },
  (t) => [primaryKey({ columns: [t.subjectType, t.subjectId] })],
);

export const releases = sqliteTable("releases", {
  tranche: integer("tranche").primaryKey(),
  releaseDate: text("release_date"),
  recordCount: integer("record_count").notNull(),
  typeCounts: text("type_counts").notNull(),
  agencyCounts: text("agency_counts").notNull(),
  hostedMediaBytes: integer("hosted_media_bytes").notNull(),
  hostedMediaCount: integer("hosted_media_count").notNull(),
  missingMediaCount: integer("missing_media_count").notNull(),
});

export const siteMeta = sqliteTable("site_meta", {
  key: text("key").primaryKey(),
  value: text("value"),
});
