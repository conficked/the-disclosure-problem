# Round 5 gaps

## Priority 1 — DIA

- **File sizes are approximate.** DIA's reading room lists sizes rounded ("0.0 MB", "1.0 MB"). Exact bytes would need a HEAD on `dia.mil`, which returns 403 to this host. `size_as_listed` carries what the catalog states and `bytes` is set only where the rounding maps to a single value.
- **No DIRD authors recorded.** The cover pages were not read (no bulk downloads), so `author` is absent rather than guessed.
- **Diagram/attachment completeness** inside each DIRD was not assessed; only the reading-room listing was read.
- The DIRD inventory list DIA sent to Congress (FOIA 00159-2018) exists only as a Black Vault mirror in the sources reachable from here, so it was not staged. DIA's own copy was not located.

## Priority 2 — CIA

- **Not catalogued.** cia.gov returns the same 42 KB site shell for every `/readingroom/collection/...` and `/readingroom/document/...` URL over plain HTTP, so the collection could not be read directly.
- The Internet Archive capture of `ufos-fact-or-fiction` (2026-10-08) exists but archive.org returned HTTP 429 on every attempt after the first two requests of the session, and I stopped rather than hammer it. **This is the largest single hole in round 5** and the first thing a fresh run should pick up, with a long delay between calls.
- CREST was not enumerated at all for the same reason.

## Priority 3 — law

- **The UAP Disclosure Act as a standalone introduced bill** was recorded from the Senate-passed text (S.2226 ES, Title XC, sec. 9001–9015) because that is what govinfo serves. The amendment page on congress.gov (S.Amdt.797 to S.2226) is Cloudflare-blocked and was not fetched.
- **Intelligence authorization acts** were not separately checked. Since FY2017 the intelligence authorization has generally ridden in the NDAA, and the NDAA sections above cover the UAP provisions found; a standalone IAA section-by-section pass was not done.
- FY2026 NDAA section numbers (1671–1673) were read from P.L. 119-60; the enactment date was not verified, so `date` is null.

## Priority 4 — Blue Book

- The series is small and complete in the catalogue: 21 file units + 9 items = 30 descriptions, 6,706 digital objects (series page states "fully available"). All 30 are in `blue_book_index.jsonl` alongside the series row.
- **Per-item digital object URLs and sizes were not captured** (that needs one page load per item, 30 calls). `digital_objects.count` is null on child rows; the series row carries the 6,706 total.
- **Blue Book's conclusion per case was not captured.** It is not in the catalogue description shown on the result list; it lives in the item's scope note or the film itself.
- The NARA catalogue JSON API (`/proxy/records/search`) began returning the SPA's HTML instead of JSON partway through the session, so all catalogue work was done through the rendered UI. `ancestorNaId` paging worked in the UI.

## Priority 5 — foreign

- **UK: 300 of 717 records captured.** Discovery's API worked and returned 300 records for `sps.searchQuery=UFO` before paging past page 3 stopped returning results; the remaining 417 are not in the file. Whether any individual file has a free digitised copy was not checked per record — the earlier MOD "UFO files" release is free to download, but that was not verified here.
- **France: no export.** The GEIPAN case-search interface loads, but no CSV/JSON export was found on geipan.fr, and data.gouv.fr's search API does not index the dataset under "geipan" or "ovni" as searched. `geipan_sample.json` carries metadata and an empty sample rather than invented rows.
- **Canada: catalog-level only.** LAC's collection search was not enumerated, so there are no reference numbers or file URLs.
- **Stretch items (Brazil, Australia, New Zealand) not attempted.**

## Cross-cutting

- archive.org rate limiting (HTTP 429) shaped this round more than any block: the DIA index, the CIA collection and any Wayback-dependent check all sit behind the same limit.
- `data/raw/congress/` hearing transcripts were not re-fetched, per instruction.
