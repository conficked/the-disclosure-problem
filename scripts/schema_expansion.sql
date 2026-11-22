-- Expansion tables for people, claims, hearings, official findings, and X intake.
-- Additive only. Do not DROP or alter existing records/documents tables.
-- Loaded by scripts/migrate_expansion.py

CREATE TABLE IF NOT EXISTS people (
  person_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  aliases TEXT,
  roles TEXT NOT NULL,
  affiliation TEXT,
  x_handle TEXT,
  primary_source_url TEXT NOT NULL,
  in_age_of_disclosure INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  added_at TEXT
);

CREATE TABLE IF NOT EXISTS claims (
  claim_id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL,
  claim_date TEXT,
  venue TEXT NOT NULL,
  venue_detail TEXT,
  quote_text TEXT NOT NULL,
  quote_type TEXT NOT NULL,
  primary_source_url TEXT NOT NULL,
  primary_source_title TEXT,
  claim_type TEXT,
  verification_status TEXT NOT NULL,
  verification_notes TEXT,
  related_record_ids TEXT,
  ingested_at TEXT,
  FOREIGN KEY (person_id) REFERENCES people(person_id)
);

CREATE TABLE IF NOT EXISTS claim_evidence (
  id INTEGER PRIMARY KEY,
  claim_id TEXT NOT NULL,
  relationship TEXT NOT NULL,
  source_kind TEXT,
  source_title TEXT,
  source_url TEXT NOT NULL,
  source_date TEXT,
  excerpt TEXT,
  notes TEXT,
  added_at TEXT,
  FOREIGN KEY (claim_id) REFERENCES claims(claim_id)
);

CREATE TABLE IF NOT EXISTS hearings (
  hearing_id TEXT PRIMARY KEY,
  hearing_date TEXT NOT NULL,
  body TEXT,
  title TEXT,
  hearing_type TEXT,
  official_page_url TEXT,
  transcript_url TEXT,
  video_url TEXT,
  notes TEXT,
  added_at TEXT
);

CREATE TABLE IF NOT EXISTS hearing_appearances (
  id INTEGER PRIMARY KEY,
  hearing_id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  sworn INTEGER,
  role TEXT,
  opening_statement_url TEXT,
  truth_in_testimony_url TEXT,
  notes TEXT,
  FOREIGN KEY (hearing_id) REFERENCES hearings(hearing_id),
  FOREIGN KEY (person_id) REFERENCES people(person_id)
);

CREATE TABLE IF NOT EXISTS official_findings (
  finding_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  issuing_body TEXT,
  document_date TEXT,
  source_url TEXT NOT NULL,
  document_type TEXT,
  summary TEXT,
  related_existing TEXT,
  notes TEXT,
  added_at TEXT
);

CREATE TABLE IF NOT EXISTS x_sources (
  post_id TEXT PRIMARY KEY,
  post_url TEXT NOT NULL,
  author_username TEXT,
  author_id TEXT,
  author_name TEXT,
  author_type TEXT,
  author_affiliation TEXT,
  created_at TEXT,
  text TEXT,
  lang TEXT,
  conversation_id TEXT,
  referenced_post_ids TEXT,
  public_metrics_json TEXT,
  has_media INTEGER,
  archive_url TEXT,
  archive_path TEXT,
  captured_at TEXT,
  capture_query TEXT,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_claims_person ON claims(person_id);
CREATE INDEX IF NOT EXISTS idx_claims_status ON claims(verification_status);
CREATE INDEX IF NOT EXISTS idx_claim_evidence_claim ON claim_evidence(claim_id);
CREATE INDEX IF NOT EXISTS idx_appearances_hearing ON hearing_appearances(hearing_id);
CREATE INDEX IF NOT EXISTS idx_appearances_person ON hearing_appearances(person_id);
CREATE INDEX IF NOT EXISTS idx_x_sources_author ON x_sources(author_username);
CREATE INDEX IF NOT EXISTS idx_x_sources_type ON x_sources(author_type);
