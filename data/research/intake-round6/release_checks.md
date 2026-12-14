# Round 6 release checks

Run 2026-12-10. Each line states the method and the result, including nulls and blocks. Candidates: `candidates.jsonl` (56 rows). No file was downloaded (bash has no internet), so every candidate has sha256 and bytes null.

| Check | Method | Result |
|---|---|---|
| 1. PURSUE Release 09+ | WebFetch `war.gov/UFO/`, `war.gov/News/releases/`, release 07 press page; web searches for "ninth release", "Release 09" | **Blocked at source, nothing found elsewhere.** All war.gov fetches returned client_error (Akamai, as in round 4); not bypassed. No official or press source names a Release 09. A DefenseScoop story of 2026-12-08 (Casepoint contract) mentions no new release. Newest known: Release 08, 2026-11-20 (held as tranche 8). |
| 1a. DoW press releases for Releases 01 to 08 | Corpus grep for article ids 4480582, 4499305, 4515408, 4539898, 4565994, 4604795, 4632058 | **Not held, not staged.** None of the press releases is in aaro_press or any export. war.gov blocks reading them, so no candidate rows; URLs are known from search results (ids above). |
| 2. aaro.mil since late Nov 2026 | WebFetch home, Case Resolution Reports, Congressional/Press Products, EFOIA Reading Room, UAP Records tabs, Presidential UAP Transparency Initiative page; searches "AARO case resolution report November 2026", "AARO Kosloski December 2026" | **Null, stale view.** All aaro.mil pages came back as stored copies with retrieved_at unknown and no hrefs; they list nothing newer than what the archive holds (newest press item 2026-02-27, held). No new case resolution, report or video found for Nov to Dec 2026. A newer item could exist and not show in these copies. |
| 3a. ODNI / dni.gov | Searches site:dni.gov UAP 2026; ODNI guidance leads | **1 candidate.** ODNI memo on the UAP NDA directive, released by Rep. Burlison 2026-08-01. The PDF has no text layer for the fetch tool; title, date and ES number come only from a DLA Piper summary and are flagged unverified. No new ODNI UAP report on dni.gov found. |
| 3b. DoD IG | dodig.mil UAP tag page | **Null.** One tagged item (DODIG-2023-109, 2024-01-25), already held. |
| 3c. NASA | Searches for 2026 NASA UAP pages | **Null.** Nothing new beyond the 2023 IST report (held). |
| 4a. CIA reading room | Searches for 2026 CIA UAP releases | **Null for official finds.** 243 "UFOs: Fact or Fiction" items held. A 2026-10-14 CIA FOIA package on Larry Bryant is reported by a secondary tracker with no official URL; not staged. |
| 4b. FBI Vault | WebFetch `vault.fbi.gov/UFO` | **Null.** 16 parts, page last modified 2013; all 16 held. No UAP collection on the Vault. |
| 4c. DIA reading room | WebFetch FOIA Electronic Reading Room | **Not resolved.** Folder "UFOs and Exotic Technology" exists; the fetch returned no file list or FileIds, so no delta against the 55 round-5 DIA items. |
| 4d. NSA UFO page | WebFetch `nsa.gov/news-features/declassified-documents/ufo` (41 titles) vs nsa_media (12 files) | **5 candidates staged** (public Yeates affidavit, "UFO Hypothesis and Survival Questions", "UFO's and the IC Blind Spot", JANAP 146, Campaigne). About 30 more listed titles are not held (State airgrams, DIA Iran 1976 report, JCS Iran report, Congo metal fragment exploitation report, GAO Roswell report, Callimahos, court Memorandum and Order, others); not staged because no file URL was read for them. |
| 4e. OSD/JS FOIA reading room (WHS), not inventoried before | WebFetch listing (stored copy, about 70 filenames) and each file at `esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/` | **17 candidates staged** (files that opened). Newest: 26-F-2486 and 26-F-2570, 40 pages released 2026-05-18 (Grusch v. DoD, 1:26-cv-00607 per filename). Failed to open (client_error): 24-F-0489 (UAPx briefing), 24-F-0893, 18-F-0724 (Russo DOPSR), Bearden ADA068988, ADA128307, 2d_af_1. Not tried: legacy files (proj_b1, nas_re1, onr_ph1, usaf_f1/f2, afUFOsandUAPsf1, asdpa1, assort1, dep_ba1, rosswe1, nasa_u1, roswell.pdf, images). RoswellReportCaseClosed.pdf and the HRR Vol. 1 are already held. |
| 5. NARA RG 615 | WebFetch archives.gov `rg-615` (last reviewed 2026-10-27), `rg-collections` (reviewed 2026-12-02), UAP bulk download page (modified 2026-12-02) | **Null.** RG 615 lists 9 agency series (FAA, NRC, ODNI, OSD, NSA, State, FBI, DAF, CBP); nara_items holds rows for all 9 and all listed transfer numbers. No new series named. catalog.archives.gov item-level delta not run (no API key this round). |
| 6a. Chile SEFAA | WebFetch "Casos Noviembre 2026" post (2026-12-04) | **21 rows staged: 18 new cases, 3 re-publications** (1357, 1358, 2298 already held under other files). PDFs refused to the fetch tool (robots), so location and classification are not recorded. |
| 6b. Canada | Sky Canada report page and Gov. of Canada Publications record; SRSR meeting 51 minutes | **2 candidates.** OCSA Sky Canada report (June 2025, 59 pp) is not held. SRSR motion to study it agreed 11 to 0 on 2026-11-26. |
| 6c. UK | Searches for 2026 UK FOI/UAP | **3 candidates:** ONR FOI202601061 (not held), Transport Scotland FOI 202600520032 (partial release), [2026] UKFTT 227 (GRC) MOD UAP appeals. Seen, not staged: Welsh Government ATISN 27079 (s12 refusal, no records); ICO IC-403783-j5v4 (anti-drone tech, not UAP). |
| 6d. Australia | Search hit on defence.gov.au | **1 candidate:** Defence FOI 852/25/26 (UAP Senate Estimates brief). |
| 6e. Denmark | Pointer from a tracker; official PDF read | **1 candidate, scope call:** Defence Command reassessment of the Borris 2025-09-28 shooting (objects assessed as probable drones). |
| 6f. France GEIPAN | WebFetch `geipan.fr/fr/node/61623` | **Blocked** (robots). Not staged. |
| 6g. Germany | Corpus check | Bundestag 21/8323 and 21/8662 already held. |
| 6h. Japan, Brazil, NZ, others | Searches | **Null for official 2026 releases.** Japan: only press coverage of the parliamentary group. Brazil: news only; a CMRI appeal decision (298/2025) surfaced but was not read. |
| 7a. Congress 2026 hearings | hearings.csv (newest 2025-09-09); searches | **Null.** No UAP hearing held in 2026 found. |
| 7b. Congress documents | oversight.house.gov and burlison.house.gov releases | **5 candidates:** Luna letter to Hegseth (2026-03-31); Burlison CIA and FBI letters on 1996 Brazil (2026-07-08); Burlison MITRE interrogatories (2026-05-26); Burlison statement on House adoption of UAP amendment to FY2027 NDAA (2026-07-22). Amendment text not found: rules.house.gov H.R. 8800 table shows no UAP entry; HASC FY27 NDAA text (2026-12-08) has no UAP hit in the first 100k characters read. |
| 7c. CRS | Searches | **Null.** No CRS UAP product found. |
| 7d. GAO | Searches | **Null.** No GAO UAP/AARO report found, though FY2025 NDAA sec. 6801 requires a GAO review of AARO. |

## Blocks

- war.gov: every page refused (client_error). Not bypassed.
- aaro.mil: only stored copies with no hrefs and unknown retrieval date.
- esd.whs.mil: listing pages refused on live fetch; stored listing and most files readable; six files refused.
- sefaa.dgac.gob.cl PDFs and geipan.fr: refused (robots).
- congress.gov amendment pages: refused (robots).
