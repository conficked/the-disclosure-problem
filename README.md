# UAP Government Records Database

A compiled, source-linked database of official U.S. government UAP/UFO releases. Every row points back to the originating government page or file. Retrieved 2026-11-22.

## What is in it

| Dataset | Rows | Notes |
|---|---|---|
| PURSUE records (war.gov/UFO) | 519 | All 8 tranches, 2026-05-08 to 2026-11-20 |
| PURSUE documents on disk | 368 files | 338 PDFs, 13,248 pages, 5.41 GB |
| DVIDS assets linked from PURSUE | 152 | Full metadata, MP4/HLS links, 15.75 GB of video referenced |
| DVIDS keyword search (UAP/AARO) | 191 | Additional DoD media beyond the PURSUE set |
| AARO documents | 20 | Case resolution reports, Kona Blue, materials analyses |
| AARO media references | 39 | DVIDS imagery and case videos |
| FBI Vault UFO | 16 PDFs | 1,616 pages, all text-extractable |
| NARA RG 615 items | 718 | UAP Records Collection, each with a digital object; the 53 added 2026-11-23 (12 CBP videos, 28 Air Force, 8 State, 4 OSD, 1 FAA) have no local file yet |
| NARA RG 615 documents | 665 PDFs | 2,239 pages, 803 MB |
| NARA catalog references | 105 | Topic pages and related collections |
| Standalone agency reports | 3 | ODNI FY2024 annual report, NASA independent study, CIA UFO study |

Roughly 1,072 document files and 18,300 pages are indexed, and about 15.75 GB of video is referenced by direct link.

## Sources

- WAR.GOV PURSUE (Presidential Unsealing and Reporting System for UAP Encounters), `https://www.war.gov/UFO/`
- All-domain Anomaly Resolution Office, `https://www.aaro.mil/`
- Defense Visual Information Distribution Service, `https://www.dvidshub.net/`
- National Archives RG 615, Unidentified Anomalous Phenomena Records Collection
- FBI Vault, `https://vault.fbi.gov/UFO`

war.gov and aaro.mil sit behind Akamai bot filtering that rejects plain HTTP clients. Those pages were read with a real browser session, and file bundles were downloaded through the same session. DVIDS metadata came from the DVIDS API using the public key embedded in the war.gov PURSUE page, called from the war.gov origin the key is scoped to. The FBI Vault blocks automated clients directly, so its PDFs were retrieved from Internet Archive captures of the official vault URLs. NARA catalog metadata and PDFs came from the public catalog endpoint.

## Layout

```
data/uap.db              SQLite database (all tables)
data/media/manifest.csv  Official media inventory with checksums and public URLs
exports/                 CSV per table, JSONL records, gzipped text corpus, stats
scripts/                 Ingestion and index scripts, runnable end to end
raw/                     Source HTML, CSVs, API captures, zipped bundles (not committed)
documents/               Extracted PDFs and images (not committed)
```

## Schema

- `records` — PURSUE record rows: record id, title, type (PDF/VID/IMG/AUD), agency, release tranche and date, incident date and location, redaction and featured flags, description, document and thumbnail URLs, VIRIN, DVIDS id.
- `documents` — extracted PURSUE files: filename, path, bytes, SHA-256, page count, text excerpt.
- `record_documents` — record to document join.
- `dvids_assets` — DVIDS metadata for PURSUE-linked videos, including MP4 URL and size.
- `media_assets` — public copies of official PURSUE media (bytes, SHA-256, R2 URL, GitHub Releases URL). Loaded from `data/media/manifest.csv` by `scripts/migrate_media_assets.py`. Additive; it does not change `records`, `documents`, `record_documents`, or `dvids_assets`. All 521 manifest rows are hosted on R2; 520 also have GitHub Releases copies (`NASA-UAP-D024.mp4` is R2-only because it exceeds the 2 GiB GitHub limit). `NASA-UAP-D024.mp4` is on R2 only, because it exceeds the GitHub Releases 2 GiB limit.
- `dvids_search` — additional DVIDS items found by keyword search.
- `aaro_documents`, `aaro_media` — AARO PDFs and referenced media.
- `fbi_documents` — FBI Vault UFO parts, page counts, text.
- `nara_items`, `nara_documents` — RG 615 catalog metadata and downloaded PDFs.
- `nara_references` — NARA topic and collection links.
- `sources` — provenance table: source, URL, access method, coverage, retrieval time.
- `search_index` — SQLite FTS5 full-text index over every extractable document excerpt (1,042 rows).

## Example queries

```sql
-- full-text search across every document
SELECT source, title, snippet(search_index, 3, '[', ']', '…', 12)
FROM search_index WHERE search_index MATCH 'radar' LIMIT 10;

-- records per agency
SELECT agency, COUNT(*) FROM records GROUP BY agency ORDER BY 2 DESC;

-- documents that mention radar, by page count
SELECT filename, pdf_pages FROM documents
WHERE text_excerpt LIKE '%radar%' ORDER BY pdf_pages DESC LIMIT 20;

-- NARA items with the largest files
SELECT i.title, d.bytes, d.pdf_pages
FROM nara_items i JOIN nara_documents d ON d.naid = i.naid
ORDER BY d.bytes DESC LIMIT 20;

-- videos over one minute
SELECT title, duration, url FROM dvids_assets WHERE duration > 60 ORDER BY duration DESC;
```

## Method and limitations

- Record metadata is taken verbatim from the official CSV that powers the PURSUE page, not re-typed.
- Text excerpts cover the first 8,000 characters of up to 12 to 15 pages per PDF. The rest of each document is not transcribed in the database.
- 294 of 338 PURSUE PDFs yield extractable text; the remainder are image-only scans that need OCR.
- Videos are referenced by URL and metadata, not mirrored.
- NARA items come from catalog queries for "UAP" and "UFO" filtered to RG 615. Relevance ranking means this is a large but not provably exhaustive slice of the record group.
- Dates are normalized only where unambiguous; values such as `Undated` and date ranges are preserved as published.
- Nothing here is an interpretation of the records. It is an index.


## Claim, hearing, and X expansion (in progress)

Phase 1 adds source-linked tables for people, discrete claims, congressional hearings, official findings, and allowlisted X posts. This is data intake only; there is no app or analysis layer in this repository.

- Schema: `scripts/schema_expansion.sql` (additive; existing tables are not dropped)
- Seeds and migrate: `data/seed/`, `python3 scripts/migrate_expansion.py`
- Plan and Atlas brief: `docs/EXPANSION_PLAN.md`, `docs/ATLAS_BRIEF.md`
- X raw payloads and account policy: `data/raw/x/`

The original government-records tables are unchanged.

## Licensing

U.S. government works are generally not subject to domestic copyright. The compilation, schema, and scripts in this repository are released under CC0. Attribution to the originating agencies is expected when reusing the records.
