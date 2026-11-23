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
