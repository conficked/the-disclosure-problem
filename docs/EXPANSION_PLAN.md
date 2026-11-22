# Expansion plan (phase 1 data intake)

This repo started as a source-linked index of official U.S. government UAP/UFO releases. Phase 1 adds people, discrete claims, congressional hearings, official findings, and a tightly scoped X intake. It is a data-intake pass only. Do not build apps, UIs, analysis layers, or heavy tooling here. Jake will build the project later in Claude Code.

Schema SQL: `scripts/schema_expansion.sql`. Seed CSVs: `data/seed/`. Apply with `python3 scripts/migrate_expansion.py` (additive; it will abort if existing `records` or `documents` counts change). Atlas cross-check brief: `docs/ATLAS_BRIEF.md`.

## What was already here

PURSUE/war.gov records (519), local PURSUE files indexed (368), DVIDS assets (152) plus keyword search (191), AARO documents (20) and media (39), FBI Vault (16), NARA RG 615 (665 items and PDFs), standalone agency reports (3), and an FTS5 index (1,042 excerpts). Layout, licensing, and method notes are in the root README. `raw/` and `documents/` at the repo root stay uncommitted.

## Gaps this expansion starts to fill

The original database is a government-records index. It has no people table, no per-claim records, no hearing/testimony register, and no place to hang official rebuttals against public claims. Several important official products were also missing from the existing tables, including AARO Historical Record Report Volume I and the 2021–2023 ODNI reports (FY2024 and the NASA and CIA papers were already present as `agency_reports`).

## Quality issues in the existing data (do not silently rewrite)

- **Two-digit year pivot:** `scripts/build_db.py` parses incident dates with `%m/%d/%y`. In Python that maps years 00–68 to 2000–2068, so 78 records show incident years 2045–2067 even when the title clearly refers to 1945–1967 (example: `CIA-UAP-D022` is titled 1965 but stored as `2065-02-01`). Keep the original fields. A later correction should add a parallel corrected date, not overwrite the published value.
- **222 records have no `record_id`.** These are mostly archival box/file titles that do not match the `AAA-UAP-D###` pattern. Not necessarily duplicates.
- **141 records have no local document join:** all 16 audio records and 125 of 137 videos. Expected, because videos are referenced rather than mirrored. All 336 PDFs have a `document_url`.
- No SHA-256 duplicates were found in `documents` or `nara_documents`.
- NARA coverage is a large but not provably exhaustive slice of RG 615, as the README already says.
- Text excerpts are the first ~8,000 characters of up to 12–15 pages; 294 of 338 PURSUE PDFs have extractable text.

## New tables (summary)

Every new row needs a source URL.

| Table | Purpose |
|---|---|
| `people` | Journalists, filmmakers, officials, witnesses, claimants. `person_id` is a stable slug. |
| `claims` | One discrete claim per row: who, date, venue, quote or close paraphrase, primary source URL, claim type, verification status. |
| `claim_evidence` | Links a claim to supporting, contradicting, official, or contextual evidence, each with a source URL. |
| `hearings` | Public congressional hearings (and later, briefings if a public record exists). |
| `hearing_appearances` | Person-to-hearing rows, including sworn status when known. |
| `official_findings` | AARO/ODNI/DoD/NASA/FOIA/DOW products used to cross-check claims. |
| `x_sources` | Normalized posts from an allowlisted set of accounts. |

Field-level definitions are in `docs/ATLAS_BRIEF.md` and `scripts/schema_expansion.sql`.

## Verification statuses (claims)

- `corroborated` — independent primary evidence supports the specific claim
- `contradicted` — primary evidence or an official finding conflicts with the specific claim
- `unverified` — not enough public evidence to corroborate or contradict
- `unfalsifiable` — framed so public evidence cannot test it

Do not overclaim in either direction. A hearing record proves that someone said something, not that the thing said is true. Official findings are evidence, not automatic refutations of every nearby claim. Classified-program or prosaic explanations belong on a claim only when sources actually support them.

## X intake rules

Store raw API payloads under `data/raw/x/` and normalized rows in `x_sources`. Allow only official agency accounts, members of Congress, named journalists at established outlets, and the principals themselves. Principals' posts are claim material, not evidence. Exclude anonymous, parody, fan, and look-alike accounts. See `data/raw/x/ACCOUNT_POLICY.md`.

## Seeded in this pass

- 53 people, including Jake's priority names (Corbell, Lazar, Knapp, Grusch), Age of Disclosure figures listed on Prime Video / IMDb / TV Guide as of 2026-11-22, hearing witnesses, and key AARO/DoD officials
- 6 public hearings (May 17, 2022; April 19, 2023; July 26, 2023; November 13, 2024; November 19, 2024; September 9, 2025). No public 2026 UAP hearing had been noticed as of mid-November 2026
- 15 official findings, including ODNI 2021–2024 reports, AARO Historical Record Report Vol. I, NASA IST, and selected AARO case papers already in the database

Claims rows were not invented. Atlas should extract them from hearing transcripts, written statements, the film, interviews, and allowlisted X posts, with verbatim or clearly marked paraphrases and source URLs.
