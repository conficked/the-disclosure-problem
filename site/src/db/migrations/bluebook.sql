-- The Blue Book scan text, in its own D1 database (binding BB): one row per page with readable OCR text.
CREATE VIRTUAL TABLE IF NOT EXISTS bluebook_fts USING fts5(
  naid UNINDEXED, page UNINDEXED, body, tokenize='porter unicode61'
);
