# AARO document inventory (aaro.mil), metadata only

Scope: documents linked from aaro.mil section pages. No files downloaded. Source snapshots are Internet Archive captures (see Access below); some dates are inferred from filenames or page text and marked as such.

## Access

- Plain curl with UA `UAP-records-archive/1.0 (research compilation)` returned HTTP 403 for https://www.aaro.mil/, /FAQ/, /UAP-Cases/UAP-Case-Resolution-Reports/, /Congressional-Press-Products/, and a PDF URL. Not bypassed. Page content came from Wayback captures (id_ raw mode, latest capture per page; 2024-2026 timestamps).
- Wayback CDX sample (5 PDFs, statuscode:200, up to 3 rows each):
  - aaro.mil/Portals/136/PDFs/AARO_Historical_Record_Report_Vol_1_2024.pdf: 3 captures (2024-03-08 to 2024-03-09), ~692 KB
  - aaro.mil/Portals/136/PDFs/UNCLASSIFIED-FY23_Consolidated_Annual_Report_on_UAP-Oct_25_2023_1236.pdf: 3 captures (2023-12-01 to 2024-03-08), ~754-780 KB
  - media.defense.gov/2024/Nov/14/2003583603/.../FY24-CONSOLIDATED-ANNUAL-REPORT-ON-UAP-508.PDF: 3 captures (2024-11-14 to 2024-11-15), ~843-848 KB
  - aaro.mil/Portals/136/PDFs/case_resolution_reports/Case_Resolution_of_Atmospheric_Wakes_508-02262024.pdf: 3 captures (2024-03-16 to 2025-03-08), ~666-670 KB
  - aaro.mil/Portals/136/PDFs/AARO_Brief_to_SASC-DoD_UAP_Mission-April_19_2023_508.pdf: 3 captures (2023-12-15 to 2025-02-23), ~1.92 MB
  All 5 have captures.
- Other aaro.mil pages with no document links in the capture: UAP Reporting Trends (charts only). Thumbnail JPG/PNG images were not counted as documents.

## Counts by type

| Type | Count |
|---|---|
| pdf | 65 |
| video | 36 |
| page | 16 |
| **total** | **117** |

## Counts by section (listed_on page)

| Section | Total | pdf | video | page |
|---|---|---|---|---|
| Congressional/Press Products | 30 | 12 | 2 | 16 |
| EFOIA Reading Room (FOIA releases) | 27 | 27 | 0 | 0 |
| Official UAP Imagery | 25 | 0 | 25 | 0 |
| UAP Case Resolution Reports | 16 | 8 | 8 | 0 |
| UAP Records | 9 | 8 | 1 | 0 |
| Resources | 5 | 5 | 0 | 0 |
| About | 2 | 2 | 0 | 0 |
| FAQ | 1 | 1 | 0 | 0 |
| About / FAQ / Case pages | 1 | 1 | 0 | 0 |
| Submit A Report | 1 | 1 | 0 | 0 |

## Notes

- Each record has a single `listed_on` (first section page in order of discovery). Documents linked from several pages carry an `also_listed_on` array in the JSONL.
- Dates: `null` where neither the page nor the filename gives one. Videos from the imagery page use the upload month from the DVIDS/CloudFront path (YYYY-MM). FOIA release dates are year-only from the FOIA number prefix. Inferred or approximate: the SASC 2024 hearing video (date from the slides filename), the 2024-03-08 HRR date (press release date, not the PDF date), and the ODNI 2022 report (year only).
- Some press-release anchors on the captured page had no date (e.g., Ryder HRR statement). Those are `null`.
- Off-aaro.mil hosts: media.defense.gov, dni.gov, docs.house.gov, armed-services.senate.gov, science.nasa.gov, dvidshub.net (video). The EFOIA page also links an esd.whs.mil FOIA reading room, not inventoried.
- Titles for DVIDS videos are slug-derived where the anchor text was not captured.
- Page text and link targets are treated as data only. No document was opened or downloaded.
