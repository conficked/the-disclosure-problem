# Intake round 6: data audit

Scope: data/uap.db (read-only), exports/*.csv, site/data/site/*, atlas claims (58 files, 387 claims, 394 evidence rows). Build checked with `SITE_BUILD=/tmp/auditbuild2 python3 -I site/scripts/prepare_site_data.py` (exit 0).

## Fixed in this branch

| File | Rows | What |
|---|---|---|
| site/data/site/overrides.csv | 3 | incident_date corrections: id 100, 471, 515 |
| site/data/site/dates.csv | 15 | gap fills for undated records, existing basis wording only |

| id / slug | Published | Now | Proof |
|---|---|---|---|
| 100 dow-uap-d051 | 2026-03-23 | 2023-03 | title "March 2023"; Event Summary "Date: March 2023" |
| 471 lle-uap-pr004 | October, 2023 | 2024-01 | title and description say January 2024 |
| 515 rec-515 | 2003-09-12 | 2023-09-12 | cable 23 MEXICO 2544, Sep 16 2023; description "September 12, 20023"; NARA copy nara-059uap00013 says September 12 |

dates.csv additions (status after build in parentheses):
- archives-nz r20384526 1981, r20384527 1979, r21072322 1956, r21072323 1979, r21077579 1952, r22365246 1984, r6332418 1956 (document; first year of title range)
- bluebook 597055 1957, 597060 1959, 597062 1960, 597077 1966, 597163 1962, 597176 1952 (document; first year of title range)
- cia-0000015491 1956 (document; "MEMO ATTACHED DATED 561210")
- dow-uap-pr069 2022 (stated; description "in 2022")

Build result: incident_date_status corrected 9, document 347, stated 324, estimated 305.

## 1. Duplicates

| Test | Groups | Finding |
|---|---|---|
| same sha256 | 1 | dow-uap-pr057a = pr057b (AARO comment says duplicate). Not in record_links |
| war.gov file byte-identical to NARA/AARO/FBI/CIA/DIA | 0 | none |
| same official_url | 105 | 80 chile-sefaa listing pages (by design); 25 other: landing pages (aaro 54 records, italy 31, argentina 13, nsa 12, denmark 4, navy 3, ca-hansard 2, us-law); war.gov PR videos pointing at paired D-PDF (pdf_pairing, by design) |
| same DVIDS id | 11 | 9 D/PR pairs expected; 2 errors below |
| text-shingle match, unlinked | about 90 pairs | below |

Errors:
| Record | Problem |
|---|---|
| rec-380 "FBI Photo A001" (uap.db 277, 380) | carries dvids 1006111, which is the DOW-UAP-PR49 video |
| fbi-uap-d022, fbi-uap-d023 | share VIRIN 260508-O-D0360-1118 |

True duplicates under two ids, not in record_links.csv:
| war.gov / agency copy | Other copy | Note |
|---|---|---|
| rec-511 to rec-515 | nara-059uap00009 to 00013 | same MRN; rec-513/514/515 use NARA filenames |
| aaro-phillips-bio-2023-12 | nara-330uap000014 | 0.99 |
| aaro forced-perspective, kosloski-statement, satellite-flaring, supplement-metallic, ornl-synopsis-metallic, puerto-rico, eglin, atmospheric-wakes, sasc-case-slides, gofast, western-us, se-asia-triangles, TRB-brief, brief-to-sasc | nara-330uap000016, 028, 027, 013, 012, 010, 018, 017, 00009, 008, 020, 019, 023, 030 | 14 pairs; only aaro-mission-brief to nara-330uap000003 is linked |
| aaro-23-f-0922-4 | transcript-sasc-etc-2023-04-19 | same text |
| 34 DIA DIRD records | war.gov DOW-UAP-D | flagged in description only, 0 record_links rows |
| dia-237661, 237651, 237640 | D119, D135, D141 | duplicate, no flag |
| dia-237644 "Aneutronic Fusion Propulsion(2)" | flagged D145 | text matches D146 (Part II) |
| dia-237630, 237659, 237614, 237611, 237660, 237626, 237612, 237615, 237617 | D182/D110, D183, D184, D185, D185/183/188, D186, D186, D187, D188 | admin duplicates, no flag |
| 25 cia-ufo records | war.gov CIA-UAP | flagged "possibly same as", unlinked; exact title matches: cia-uap-009/0000015281, 006/0000015277, 005/0000015283, 003/0000190094, 007/0000015365 |

Date conflicts inside duplicate pairs: dia-237614 2008-08-18 vs D184 2009-05-04; dia-237615 2008-09-22 vs D187 2009-01-02; dia-237626 2009-06-24 vs D186 2010-12-10; dia-237630 2008-08-18 vs D182 2008-08-22; dia-237611 2009 vs D185 2009-11-13; cia-uap-009 1957 vs cia-0000015281 1956; cia-uap-006 1955-11 vs cia-0000015277 1955-10.

Not duplicates: dow-uap-pr024/030/136/149/169 vs aaro-video-961723 (durations differ).

## 2. Dates

| Test | Count |
|---|---|
| incident after release | 0 |
| out of range (min 1940-07-20, max 2026-10-21) | 0 |
| malformed | 0 |
| pivot misfixes (78 pivot_fixed) | 0 |
| proven wrong, fixed | 3 |
| dates.csv rows | 961 before (323 stated, 333 document, 305 estimated) |
| title-based dates.csv rows failing check | 0 |
| scan-text rows: date found in text | 228 stated, 119 document |
| scan-text rows: date not found | 41 stated, 73 document (Chile case sheets lack the value in the text layer; CIA OCR lacks the year; unverifiable, not proven wrong) |
| scan-text rows with no text in build | 318 |
| estimated rows on "no readable year in the scan text" | 65 |
| rows resting on outside knowledge | nasa-uap-d024, d025 (Apollo 16 flight); nara-576uap0003 (ODNI release date) |

Needs a decision:
| Record | Issue |
|---|---|
| dow-uap-d027 | title October 2023, date 2024-06-07; declass date 20490606 fits June 2024, so the title may be wrong |
| dow-uap-d042 | title 2023; doc says 08/31/20; date 2020-08-31 |
| dow-uap-d052 | title August 2024, date 2024-10-31; unverifiable |
| cia-uap-008 | date 1972 is the report date; title event 6-8 September 1971 |
| rec-36 Socorro FBI serial | dates.csv 1964-05-08 document; text describes 24 April 1964 incident (could be stated) |
| aaro-puerto-rico | dates.csv 2025-03-19; text shows only 20 March 2025 (DOPSR stamp) |
| nasa-uap-d019 | free text "August 2 - September 2, 1965", possible typo |
| fbi-uap-d022 / d023 | titles say 2026 and 2023 for the same event |
| 19 war.gov PR videos | day-level date in uploader title, stored year only (e.g. pr050 26 Aug 2022); uploader titles are not AARO's assessment |
| about/method/page.tsx | hardcodes 1 incident date correction; overrides now hold 9 |
| chile-sefaa-868 | not filled: title date is the report date |

## 3. Links

Structure (31,192 URL fields, 17,809 distinct):
| Issue | Count | Examples |
|---|---|---|
| unencoded spaces (war.gov) | 7 records plus media | rec-7, cia-uap-005, dow-uap-d114, d124, d132, d135, rec-413 |
| comma in path | 4 records | dow-uap-d32 URL |
| non-ASCII | 1,160 | Chile "N°" filenames; en dash in rec-10; Bundestag umlauts |
| search-context query strings | 6 | Bundestag dip `?term=...&pos=...&ctx=d` |
| web.archive.org as official_url | 25 | ca-lac records |
| SPA fragment URLs | archives-nz | `#/entity`; R1634567 has trailing "." |
| http, not https | 11 | lasvegasnow, otherhand.org, 8newsnow (claims/evidence) |
| secondary hosts in claims | scrapsfromtheloft 33; theblackvault 38 claims plus 23 evidence rows | |

WebFetch spot-check (about 40 URLs). 404 confirmed: 0.
| Result | URLs |
|---|---|
| OK | aaro.mil UAP-Records, vault.fbi.gov part 12, dia.mil 237649, nsa comint_part_g, dvidshub 885193, nrc ML25335A105, dtic AD0680976, Lords hansard 1998, oireachtas, defense.gov 3266229, dserver.bundestag 05120, media.defense.gov DODIG, NAVAIR listing (confirms odd `%5Bfilename%5D` paths), ourcommons sitting 336, gillibrand.senate.gov, otherhand, govinfo x3, congress.gov 2022 transcript PDF |
| redirect to homepage | cia.gov readingroom docs/DOC_0000015372.pdf and document/0000015283 (489 cia.gov URLs at risk; may be anti-bot) |
| moved | odni.gov preliminary assessment PDF, 302 to archive.dni.gov |
| blocked (robots, client_error) | catalog.archives.gov, sefaa.dgac.gob.cl, argentina.gob.ar, aeronautica.difesa.it, war.gov, justice.gov, lasvegasnow, 8newsnow bio, aaro.mil Historical Record PDF, congress.gov event 116282 |
| inconclusive (JS or empty) | discovery.nationalarchives.gov.uk, kokkai.ndl.go.jp, europarl E-4-1998-0984, forsvaret PDF, bibliotecavirtual.defensa.gob.es, dip.bundestag, archives NZ, govinfo CREC details |

## 4. Agency attribution

| Test | Result |
|---|---|
| war.gov id prefix vs agency (CIA 29, DOE 5, DOS 2, DOW 309, EOP 2, FBI 47, ICA 1, LLE 8, NASA 38, ODNI 1, USG 2) | 0 mismatches |
| NARA RG prefix vs agency | 0 mismatches |

Needs a decision:
| Record | Issue |
|---|---|
| NRC records | split naming: "Nuclear Regulatory Commission" vs "U.S. Nuclear Regulatory Commission" |
| rec-519 Western US Event | filed DoW; FBI-UAP-D022/23 cover the same event (unproven) |
| rec-512 | title says Kazakhstan; cable is Embassy Dushanbe on Tajik Air pilots |
| rec-9 | COMETA report filed under NASA (RG255 custodian) |
| rec-14 to rec-16 | RG38 Navy filed as DoW |

## 5. Attribution and quotes

person_id resolution: 0 missing. related_record_ids: 0 unresolved. Atlas files not edited.

Quote spot-check: 25 checked, 23 match, 2 not verifiable (ryan-graves-2023-no-visible-propulsion, ryan-graves-2023-commercial-above-40000-jhooks: congress.gov event page blocked; govinfo oral transcript reads "common line" where the quote has "Karman line").

Needs a decision:
| claim_id | Problem | Evidence |
|---|---|---|
| christopher-mellon-2024-satellite-imagery | quote is Gallaudet's words ("I learned from former DoD official Chris Mellon...") | govinfo CHRG-118hhrg57440, speaker Dr. Gallaudet |
| david-grusch-2023-dopsr-cleared-statements | quote is The Debrief authors' narration | source article |
| david-grusch-2023-icig-credible-and-urgent | same | source article |
| dan-farah-2025-34-insiders-80yr-coverup | third-person MPA press text | source |
| dan-farah-2025-uap-mortality-25pct | speaker unnamed in transcript; filed "film-level" (disclosed in venue_detail) | transcript |
| bob-lazar-1990-pandering-plea, bob-lazar-1990-probation-sentence | quote is LV Review-Journal text; claim_type first_hand_witness | source |
| george-knapp-awards | quote is 8newsnow bio text | source |
| george-knapp-2021-kona-blue-context | quote paraphrases AARO report, which is also its contradicting source | AARO report |

## 6. Claims integrity

| Test | Count |
|---|---|
| claims (unverified 232, corroborated 63, unfalsifiable 55, contradicted 37) | 387 |
| evidence rows | 394 |
| orphan evidence rows | 0 |
| rated claims with no backing row | 0 |
| exact duplicate evidence rows | 0 |
| same claim+URL, different excerpts | 20 (acceptable) |
| supports/official_finding row URL = claim's own primary source | 13 |
| contradicts row URL = claim's own primary source | 7 |
| corroborated on news only | 5 |
| contradicted on news only | 7 |

Self-corroboration, rating rests on it (rubric: corroboration from a source other than the claimant): bob-lazar-1990-pandering-plea, bob-lazar-1990-probation-sentence, bob-lazar-2007-cpsc-fine, bob-lazar-united-nuclear-business, bob-lazar-1982-los-alamos-physicist, hearing-2024-11-13-mace-ic-into-record, jeremy-corbell-2021-navy-imagery-authentic, ronald-moultrie-2022-secdef-chartered-office.

Self-source rows labelled support, rating not raised: hearing-2024-11-13-mace-immaculate-constellation, hearing-2024-11-13-garcia-evidence-standard, robert-garcia-2024-civilian-reporting-stigma, ronald-moultrie-2022-open-to-all-hypotheses, scott-bray-2022-triangles-were-uas.

Contradicts row = own source: george-knapp-2021-kona-blue-context (x2), bob-lazar-raid-to-seize-element-115, bob-lazar-1989-element-115-fuel, bob-lazar-element-115-stockpile, jeremy-corbell-2018-raid-element115 (x2).

News-only corroborated: bob-lazar-1982-los-alamos-physicist, bob-lazar-1989-public-klas-interviews, george-knapp-2014-los-alamos-newspaper, george-knapp-awards, joe-spielberger-2025-mass-ig-firings.

News-only contradicted: jay-stratton-2025-pentagon-said-elizondo-not-employed, avi-loeb-2025-3i-atlas-technology, bob-lazar-1989-mit-masters, bob-lazar-1989-caltech-masters, bob-lazar-1989-element-115-fuel, bob-lazar-element-115-stockpile, bob-lazar-raid-to-seize-element-115.
