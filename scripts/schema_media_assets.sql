-- Additive only. Does not alter records, documents, record_documents, or dvids_assets.
CREATE TABLE IF NOT EXISTS media_assets (
  id INTEGER PRIMARY KEY,
  record_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  tranche INTEGER,
  type TEXT,
  bytes INTEGER,
  sha256 TEXT,
  mime TEXT,
  official_url TEXT,
  source_url TEXT,
  source_kind TEXT,
  r2_url TEXT,
  github_release_url TEXT,
  notes TEXT,
  fetched_at TEXT,
  UNIQUE (record_id, filename)
);
