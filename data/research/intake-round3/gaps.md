# Gaps: what was looked for and not found

Round 3, 2026-11-23. Each entry says what was attempted and why it stopped. Nothing here was worked around by spoofing a client or evading a block.

## Blocked hosts

| Target | Result | Response |
|---|---|---|
| `https://www.war.gov/UFO/` | Akamai "Access Denied", Reference #18.160ed217…, over a real browser session | Used the Wayback capture of 2026-11-23 14:10:32Z. Still shows Release 08 (2026-11-20); no tranche 9. |
| `https://www.aaro.mil/` | Akamai "Access Denied", same pattern | No CDX captures after 2026-11-20 returned; AARO checked only through the copies already in `aaro_documents`. New AARO case resolutions after 2026-11-20 are **not** ruled out — they are unverified. |
| `https://www.congress.gov/committees/video/.../aSDweUbGBow` | Cloudflare interstitial, twice, 8 s apart | Hearing video URL recorded as unverified in `hearing_updates.json`. |
| `https://www.c-span.org/program/house-committee/hearing-on-government-investigation-of-ufos/612133` | CloudFront 403 | No C-SPAN copy obtained. |
| `https://esd.whs.mil/FOIA/Reading-Room/Reading-Room-List_2/UFOsandUAPs` | TCP timeout (60 s), twice; Wayback CDX returned 503 | 21-F-0946 recorded with the Black Vault URL as the resolvable copy. Official reading-room copy unconfirmed. |

## Looked for, does not exist

- **A published DoD/Navy statement on the pyramid footage.** Site-restricted searches of `defense.gov` and `navy.mil` for the exact statement text return the 2020 historical-videos release and unrelated photos, not a 2021 UAPTF statement. The text exists only as an emailed press response quoted by outlets from 2021-04-12 onward.
- **Gough's actual reply in FOIA 21-F-0946.** All 80 extracted pages were searched for "pyramid", "referenced photos" and "UAPTF has included". Only PDF p. 4 matches: the reporter's incoming email. No reply from Gough, and no DoD-authored statement text anywhere in the release.
- **A second, independent primary for the "pyramid" identification.** None found beyond Bray's May 2022 testimony.
- **Any AARO, ODNI or Navy product addressing the USS Russell footage specifically.** Not in `aaro_documents` (20 items), not in the FY2024 or FY2025 consolidated annual reports (full-text grep for "Russell", "Omaha", "pyramid", "triang"), not in `official_findings` (31 rows).

## Looked for, exists but not verified

- **Hearing timestamp on the official recording.** Not obtained: congress.gov is Cloudflare-challenged and c-span.org returns 403. The timestamps recorded in `hearing_updates.json` are for the CNBC copy (`pmkn91RfjQ4`, 80:30) and come from an ASR pass over its audio, cross-checked line by line against transcript p. 16 (first screening 14:06–15:37, re-screening ~30:20–33:50). They are good to a few seconds and do not carry over to a different recording of the same hearing.
- **Official OSD/JS copy of 21-F-0946.** Reading room index is known and the file is likely there; the host is unreachable from this machine.

## Not attempted in this pass

Stated plainly so the report is not read as exhaustive coverage:

- DVIDS keyword search for new UAP/AARO items published after 2026-11-22.
- FBI Vault and NARA RG 615 increment checks.
- New `x_sources` pulls for the 2026-11-22 → 2026-11-23 window.
- Weaponized podcast episode transcription (still no exact Corbell quotes for the Grusch and jellyfish claims).
- Jellyfish UAP video file row (the 2024-01-09 X post is already captured; the original upload URL was not retrieved).

## Data caveats carried forward

- `known_index.json` normalizes URLs but does not fuzzy-match titles. An item with a changed title and a new host will read as new.
- The `records` two-digit-year pivot noted in `docs/EXPANSION_PLAN.md` is still present and was not touched.
- 222 `records` rows have no `record_id`, so `record_id` matching misses them; they were deduped on URL and sha256 only.
