CREATE TABLE records (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  record_key TEXT,
  record_id_raw TEXT,
  title TEXT NOT NULL,
  type TEXT,
  agency TEXT,
  release_tranche INTEGER,
  release_date TEXT,
  incident_date_published TEXT,
  incident_date TEXT,
  incident_year INTEGER,
  incident_date_status TEXT NOT NULL CHECK (incident_date_status IN ('ok', 'pivot_fixed', 'corrected', 'partial', 'free_text', 'stated', 'document', 'estimated', 'none')),
  location TEXT,
  redacted INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  official_url TEXT,
  thumbnail_url TEXT,
  image_alt TEXT,
  virin TEXT,
  dvids_id TEXT REFERENCES dvids(id),
  video_title TEXT,
  pdf_pairing TEXT,
  video_pairing TEXT,
  collection TEXT
);
CREATE INDEX records_tranche ON records(release_tranche);
CREATE INDEX records_agency ON records(agency);
CREATE INDEX records_type ON records(type);
CREATE INDEX records_year ON records(incident_year);
CREATE INDEX records_collection ON records(collection);

CREATE TABLE media (
  id INTEGER PRIMARY KEY,
  media_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  tranche INTEGER,
  kind TEXT NOT NULL CHECK (kind IN ('video', 'audio_video', 'image', 'pdf', 'text')),
  mime TEXT,
  bytes INTEGER,
  sha256 TEXT,
  path TEXT,
  github_release_url TEXT,
  official_url TEXT,
  source_kind TEXT,
  status TEXT NOT NULL CHECK (status IN ('hosted', 'missing', 'external')),
  notes TEXT,
  duration_s REAL
);
CREATE INDEX media_official_url ON media(official_url);
CREATE INDEX media_kind_status ON media(kind, status);

CREATE TABLE record_media (
  record_id INTEGER NOT NULL REFERENCES records(id),
  media_id INTEGER NOT NULL REFERENCES media(id),
  role TEXT NOT NULL CHECK (role IN ('primary', 'variant')),
  PRIMARY KEY (record_id, media_id)
);
CREATE INDEX record_media_media ON record_media(media_id);

-- Hand-checked and generated links between records that hold the same or closely related material; one row per direction.
CREATE TABLE record_links (
  from_slug TEXT NOT NULL REFERENCES records(slug),
  to_slug TEXT NOT NULL REFERENCES records(slug),
  relation TEXT NOT NULL,
  assessment TEXT,
  PRIMARY KEY (from_slug, to_slug)
);

-- One row per page of a file made from an archive's separate page images (Blue Book): the official image it came from.
CREATE TABLE media_pages (
  media_id INTEGER NOT NULL REFERENCES media(id),
  page INTEGER NOT NULL,
  url TEXT NOT NULL, -- path on https://catalog.archives.gov/, or an Archives NZ file id (FL…)
  bytes INTEGER,
  sha256 TEXT,
  note TEXT,
  PRIMARY KEY (media_id, page)
);

CREATE TABLE documents (
  id INTEGER PRIMARY KEY,
  filename TEXT NOT NULL,
  release_bundle TEXT,
  bytes INTEGER,
  sha256 TEXT,
  pdf_pages INTEGER,
  has_text INTEGER NOT NULL,
  text_excerpt TEXT
);

CREATE TABLE record_documents (
  record_pk INTEGER NOT NULL REFERENCES records(id),
  document_id INTEGER NOT NULL REFERENCES documents(id),
  PRIMARY KEY (record_pk, document_id)
);
CREATE INDEX record_documents_doc ON record_documents(document_id);

CREATE TABLE dvids (
  id TEXT PRIMARY KEY,
  title TEXT,
  description TEXT,
  date TEXT,
  date_published TEXT,
  duration REAL,
  url TEXT,
  mp4_url TEXT,
  mp4_bytes INTEGER,
  thumbnail TEXT,
  keywords TEXT
);

CREATE TABLE people (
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

CREATE TABLE hearings (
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

CREATE TABLE hearing_appearances (
  id INTEGER PRIMARY KEY,
  hearing_id TEXT NOT NULL REFERENCES hearings(hearing_id),
  person_id TEXT NOT NULL REFERENCES people(person_id),
  sworn INTEGER,
  role TEXT,
  opening_statement_url TEXT,
  truth_in_testimony_url TEXT,
  notes TEXT
);
CREATE INDEX hearing_appearances_person ON hearing_appearances(person_id);

CREATE TABLE official_findings (
  finding_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  issuing_body TEXT,
  document_date TEXT,
  source_url TEXT NOT NULL,
  document_type TEXT,
  summary TEXT,
  related_existing TEXT,
  record_slug TEXT, -- the site's own copy of the source document, when it has one
  notes TEXT,
  added_at TEXT
);

CREATE TABLE agency_reports (
  id INTEGER PRIMARY KEY,
  title TEXT,
  agency TEXT,
  url TEXT,
  bytes INTEGER,
  sha256 TEXT,
  pdf_pages INTEGER,
  text_excerpt TEXT,
  fetched_at TEXT
);

CREATE TABLE aaro_documents (
  id INTEGER PRIMARY KEY,
  title TEXT,
  url TEXT,
  area TEXT,
  bytes INTEGER,
  sha256 TEXT,
  pdf_pages INTEGER,
  text_excerpt TEXT,
  fetched_at TEXT
);

CREATE TABLE claims (
  claim_id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(person_id),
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
  ingested_at TEXT
);
CREATE INDEX claims_person ON claims(person_id);
CREATE INDEX claims_status ON claims(verification_status);

CREATE TABLE claim_evidence (
  id INTEGER PRIMARY KEY,
  claim_id TEXT NOT NULL REFERENCES claims(claim_id),
  relationship TEXT NOT NULL,
  source_kind TEXT,
  source_title TEXT,
  source_url TEXT NOT NULL,
  source_date TEXT,
  excerpt TEXT,
  notes TEXT,
  added_at TEXT
);
CREATE INDEX claim_evidence_claim ON claim_evidence(claim_id);

CREATE TABLE claim_stats (
  claim_id TEXT PRIMARY KEY REFERENCES claims(claim_id),
  n_supports INTEGER NOT NULL,
  n_contradicts INTEGER NOT NULL,
  n_official INTEGER NOT NULL,
  n_contextual INTEGER NOT NULL,
  n_total INTEGER NOT NULL,
  evidence_state TEXT NOT NULL CHECK (evidence_state IN ('none', 'contextual_only', 'has_evidence')),
  status_basis_gap INTEGER NOT NULL
);

CREATE TABLE claim_records (
  claim_id TEXT NOT NULL REFERENCES claims(claim_id),
  record_slug TEXT NOT NULL REFERENCES records(slug),
  PRIMARY KEY (claim_id, record_slug)
);
CREATE INDEX claim_records_slug ON claim_records(record_slug);

CREATE TABLE x_sources (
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
  captured_at TEXT,
  notes TEXT
);
CREATE INDEX x_sources_author ON x_sources(author_username);

CREATE TABLE summaries (
  subject_type TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  model TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  scope TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (subject_type, subject_id)
);

CREATE TABLE releases (
  tranche INTEGER PRIMARY KEY,
  release_date TEXT,
  record_count INTEGER NOT NULL,
  type_counts TEXT NOT NULL,
  agency_counts TEXT NOT NULL,
  hosted_media_bytes INTEGER NOT NULL,
  hosted_media_count INTEGER NOT NULL,
  missing_media_count INTEGER NOT NULL
);

CREATE TABLE site_meta (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE VIRTUAL TABLE search_fts USING fts5(
  kind UNINDEXED, ref UNINDEXED, title, body, tokenize='porter unicode61'
);
