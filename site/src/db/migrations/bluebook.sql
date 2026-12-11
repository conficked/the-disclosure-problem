-- The Blue Book scan text, in its own D1 database (binding BB): one row per page with readable OCR text.
-- The rowid is naid * 10000 + page, so counting matching files needs no column reads.
CREATE VIRTUAL TABLE IF NOT EXISTS bluebook_fts USING fts5(body, tokenize='porter unicode61');
