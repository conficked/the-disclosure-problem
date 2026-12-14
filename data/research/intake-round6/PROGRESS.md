# Round 6 progress (2026-12-10)

Branch `intake-round6` from `master` @ daf3057. data/uap.db not touched; exports/ not regenerated.

## Done
- Claims cross-examination across 51 atlas files: 27 status changes, 5 new claims, 123 evidence rows added (394 to 517), existing rows relabeled where a claim's own source was tagged as support. Loader runs clean on a throwaway DB copy: contradicted 43, corroborated 63, unfalsifiable 57, unverified 229 (was 37/63/55/232).
- New material: 56 candidates in candidates.jsonl (OSD/JS FOIA reading room 17, Chile SEFAA 21, NSA 5, Congress 5, UK 3, Canada 2, ODNI 1, Australia 1, Denmark 1). No file downloaded: sha256 and bytes null on every row. Checks in release_checks.md.
- Findings and hearings: see findings_hearings.md.
- Archive audit: see audit.md. 3 incident-date corrections in site/data/site/overrides.csv, 15 dates in site/data/site/dates.csv.

## To apply (maintainer)
1. `python3 -I scripts/migrate_expansion.py` (seed CSVs into uap.db; upserts)
2. `python3 -I scripts/ingest_atlas_claims.py` (atlas into claims, claim_evidence)
3. `python3 -I scripts/export.py`
4. In site/: `python3 -I scripts/prepare_site_data.py && python3 -I scripts/verify_site_data.py && python3 -I -m unittest discover -s tests/data`, then load D1.
5. Candidates: download each file, add sha256/bytes, then wire into the matching site collection as round 5 was.

## Needs a decision
- Misattributed quotes: christopher-mellon-2024-satellite-imagery quotes Gallaudet; david-grusch dopsr, icig and us-possesses-uaps quote The Debrief's narration; Coulthart quotes come from a reviewer's blog; some Farah, Lazar and Knapp quotes are press or bio text.
- Three Age of Disclosure claims (jay-stratton-2025-legacy-nonhuman-bodies, dan-farah-2025-soviet-1989-recovery, dan-farah-2025-two-nonhuman-species) look contradicted by HRR Vol. I; left unverified until the HRR page is re-read (aaro.mil refused the PDF).
- luis-elizondo-2021-ig-complaint now contradicted on a DoD OIG screening closure ("found no indication of misconduct", no investigation). Judgment call between contradicted and unverified.
- About 90 duplicate record pairs not linked in record_links.csv; rec-380 carries DOW-UAP-PR49's DVIDS id.
- Method page hardcodes "1 incident date" corrected outside the two-digit-year rule; overrides now hold more.
- Old evidence rows use source_kind values outside the brief's list (court_record, primary_video, principal_page, statute).
