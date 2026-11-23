# Round 5 progress

Worktree `../uap-records-db-round5`, branch `intake-round5`, base `master` @ 544f39a.
`data/uap.db` opened read-only only; `exports/` untouched. Staging outside repo: `uap-intake/round5/`, `uap-media-staging/round5/` (empty).

## Done
- [x] Step 0 known index: `uap-intake/round5/known_index.json`, 5,245 items.
- [x] P1 DIA: 55 rows (35 DIRDs + AAWSAP contract/Reid/SAP docs), DIA FileId URLs. 34 match existing `records`; 21 new. 3 evidence rows.
- [x] P3 law: 15 rows, S.2226 ES Title XC + P.L. 118-31 sec 1841-1843/7341/7343 + FY2022/2023/2025/2026 sections. 2 evidence rows on mellon.
- [x] P4 Blue Book: series 542184 + 30 child descriptions, `blue_book_index.jsonl` (31 lines).
- [x] P5 foreign: 300 UK Discovery records, GEIPAN catalog row + empty sample, LAC catalog row.
- [x] `gaps.md` written.

## Not done — a fresh run should start here
- [ ] P2 CIA: reading room unreadable over HTTP (site shell); Wayback 429. Retry with long backoff. Highest-value gap.
- [ ] P5 UK: 417 of 717 records not captured; per-file digitisation status unverified.
- [ ] P5 France: find a machine-readable GEIPAN export, then sample 20 rows.
- [ ] P5 Canada: enumerate LAC.
- [ ] P4: per-item digital object URLs and Blue Book conclusions.
- [ ] P3: standalone intelligence authorization acts.

## Completed by Claude (2026-11-23), after Hermes's run
- [x] P2 CIA: all 243 documents in the reading room collection "UFOs: Fact or Fiction?" (1,301 pages, 67.4 MB), with document numbers, page counts, PDF URLs and exact byte sizes, read from Internet Archive captures of the 13 listing pages. cia.gov serves an Akamai JavaScript challenge to scripts, so it was not read directly. Rows flagged `possible_duplicate_of` where a PURSUE CIA record looks related; confirm by file hash at hosting time. CREST beyond this collection is not enumerated.
- [x] P5 UK: 727 records from Discovery (search API plus per-record details), replacing the 300; all 300 earlier references are included. 445 files, 281 items, 275 digitised. Excluded 5 false matches (BT 31 companies, BT 110 ships, RW 10 web snapshots).
- [x] P5 France: GEIPAN publishes xlsx exports at /fr/cnes/export/cas (3,404 cases, A 955 / B 1,323 / C 1,020 / D 106, 1937–2026) and /fr/cnes/export/temoignages (6,091 testimonies). Copies with hashes in `uap-media-staging/round5/geipan/`. `geipan_sample.json` has metadata, rights and 20 factual rows. Rights: all rights reserved by CNES; reproduction only for private or educational use with their notice.
- [x] P5 Canada: 25 documents across 6 cases (Clan Lake, Prince George, Duhamel, Falcon Lake, Project Magnet, Shag Harbour) with LAC archival references, from LAC's retired 2005 exhibit via Internet Archive captures.
- [x] P4 Blue Book: the earlier index used series 542184, a 30-description film and file set. `blue_book_index.jsonl` now covers all 11 Blue Book series in RG 341: 11,955 descriptions (10,622 sanitized case files), 11,301 dated, 11,217 placed, 152,206 page images.
- [x] P3: P.L. 119-60 enactment date set (2025-12-18, verified on govinfo).
- [x] DIA: Internet Archive capture links added to all 55 rows.
- [x] Evidence review: Elizondo row changed from official_finding to contextual; Mellon legacy-program row re-sourced to the Senate text's definition (sec. 9003(11)).

## Still open
- DIA exact bytes and hashes: dia.mil refuses this host; the 55 files are in the Internet Archive.
- Blue Book per-case conclusions: not in NARA's metadata; the "List of Sightings" series is not digitised. Only the scanned record cards have them.
- Blue Book image hosting: about 360 GB for the sanitized case files alone (sampled real sizes; the catalog lists placeholder sizes).
- LAC: full holdings of the four files, and LAC's current catalogue (HTTP 403 to this host).
- CREST beyond the UFO collection; standalone intelligence authorization acts; Brazil, Australia, New Zealand.
