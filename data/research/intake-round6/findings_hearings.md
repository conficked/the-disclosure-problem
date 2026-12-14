# Round 6: findings and hearings (2026-12-10)

## official_findings.csv
| finding_id | change | source |
|---|---|---|
| aaro-fy2025-annual | source_url set to the official PDF; summary rewritten from the report's own counts (319 received, 370 resolved, 191 active archive, 9 referred, 1,870 holdings; open Navy case off Virginia) | https://www.aaro.mil/Portals/136/PDFs/FY25%20UAP%20Annual%20Report/AARO_FY2025_Consolidated_Annual_Report_on_UAP.pdf |
| aaro-flint-ridge-specimen-supplement-2026-01 | added | https://www.aaro.mil/Portals/136/PDFs/Information%20Papers/AARO_Metallic_Materials_Analysis_Supplement_Jan2026.pdf |
| dodig-2023-109-uap-evaluation | added (pre-2026, register lacked it) | https://www.dodig.mil/In-the-Spotlight/Article/3656428/press-release-evaluation-of-the-dods-actions-regarding-unidentified-anomalous-p/ |

Notes:
- FY2025 official URL returned a client error on 2026-12-10; summary read from data/raw/gov/aaro-fy2025-annual-report.pdf, whose sha256 matches the official-URL entry in site/data/site/aaro_media.json. Release date 2026-07-20 not reconfirmed on aaro.mil.
- FY2025 report is internally inconsistent: 238 cases resolved as satellite flaring (Executive Summary, Section VI) vs 44 (Section IV.C).
- A second Jan 2026 file, AARO_Aluminum_Materials_Analysis_Supplement_Jan2026.pdf, covers the same Flint Ridge specimen; relation to the metallic supplement unsettled.
- Not found: newer case resolution reports (all 8 already held), Historical Record Report Vol. II, any 2026 ODNI, GAO or DoD IG UAP product.
- Existing row aaro-starlink-flaring: wrong URL and date. Correct paper is AARO_Satellite_Flaring_Paper_508_FINAL_04222025.pdf. Left unchanged; needs a decision.

## hearings.csv
- No public congressional UAP hearing in 2026 (House Oversight Task Force on the Declassification of Federal Secrets, SASC, SSCI, HPSCI checked). The only 2026 Task Force item is the Apr 1 (dated Mar 31) Luna letter asking for UAP video.
- house-oversight-2025-09-09: official_page_url now the oversight.house.gov hearing page; notes updated.
- URL check: none confirmed broken. Unchecked: congress.gov pages (robots), YouTube videos for 2023 SASC and 2024 House (client error), senate.gov player for 2024 SASC.

## hearing_appearances.csv
- Written-statement URLs added for the five 2025 witnesses.
- sworn=0 for Kirkpatrick (2023) and Kosloski (2024): no oath in their transcripts.
- Gillibrand presiding at the 2023 SASC hearing confirmed from the transcript.

## Blocked
- war.gov: PURSUE release page and DOW-UAP-D077.
