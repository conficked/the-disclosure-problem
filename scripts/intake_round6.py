#!/usr/bin/env python3
"""Round 6 intake: the 56 candidates in data/research/intake-round6/candidates.jsonl, downloaded by Hermes into
uap-media-staging/round6/ with manifest.json (requested URL, direct or Wayback source, bytes, SHA-256, pages).

Every file is checked against that manifest. PDFs are kept byte for byte; search text is each page's text layer,
or tesseract (--psm 1) where a page has none. The four web pages (a House press release, Canadian committee minutes,
an ONR FOI answer and a UK tribunal decision) are kept as plain text of the official page, without site navigation.
SEFAA case sheets are described by scripts/foreign_gov.py's own parser. Writes site/data/site/round6_media.json and
the "round6" entries in ocr_text.jsonl. With --upload, copies each file to R2 and checks its size.
usage: intake_round6.py [--upload]
"""
import hashlib, html.parser, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import foreign_gov

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DROP = ROOT.parent / "uap-media-staging" / "round6"
MANIFEST = SITE / "data" / "site" / "round6_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
UA = "UAP-records-archive/1.0 (research compilation)"
ENV = {**os.environ, "OMP_THREAD_LIMIT": "1"}

OSD = "Office of the Secretary of Defense (OSD)"
OSDJS_PAGE = "https://www.esd.whs.mil/FOIA/Reading-Room/Reading-Room-List_2/UFOsandUAPs/"
NSA_PAGE = "https://www.nsa.gov/News-Features/Declassified-Documents/UFO/"
PD = " A U.S. government work."
GC = (" Crown copyright (Government of Canada). This is a copy of an official work published by the Government of "
      "Canada, reproduced unchanged for non-commercial use; it is not produced in affiliation with, or with the "
      "endorsement of, the Government of Canada.")
OGL = " Contains public sector information licensed under the Open Government Licence v3.0."

# n (line in candidates.jsonl) -> record. SEFAA rows (35-55) are described by foreign_gov.chile().
ITEMS = {
    0: dict(collection="osd-js-foia", slug="osd-js-foia-26-f-2486-2570-grusch-congressional-inquiry", key="OSD-JS-26-F-2486-2570",
            title="OSD/JS FOIA 26-F-2486 and 26-F-2570: OSD emails on a congressional inquiry about David Grusch (October to November 2023)",
            agency=OSD, date="2023-10-17", release_date="2026-05-18", redacted=1, source_kind="osd-js-foia-wayback",
            description="40 pages released by the OSD and Joint Staff FOIA office on 18 May 2026. OSD emails from 17 to 27 October "
                        "2023 route an inquiry from Rep. Tim Burchett's office about a reported June 2023 Air Force unauthorized-"
                        "disclosure complaint concerning David Grusch. OSD's reply of 1 November 2023 says no one from the Air Force "
                        "filed a complaint with its Intelligence Oversight office. The file name ties the release to civil case "
                        "1:26-cv-00607; the PDF itself shows no FOIA or court number. Released with redactions."),
    1: dict(collection="osd-js-foia", slug="osd-js-foia-23-f-0946-grusch-dopsr", key="OSD-JS-23-F-0946-0958-1317",
            title="OSD/JS FOIA 23-F-0946, 23-F-0958 and 23-F-1317: prepublication reviews of David Grusch's submissions (April 2023)",
            agency="Defense Office of Prepublication and Security Review (DOPSR)", date="2023-04-04", release_date="2023-09-15",
            redacted=1, source_kind="osd-js-foia-wayback",
            description="DOPSR letters, worksheets and emails clearing two submissions by David Grusch for public release: "
                        "\"Speaker/Author Summary\" (case 23-S-1405, approved 4 April 2023) and an interview question submission "
                        "(case 23-S-1707). Clearance is for publication only and does not imply DoD endorsement or factual accuracy. "
                        "Released with redactions."),
    2: dict(collection="osd-js-foia", slug="osd-js-foia-25-f-2554-elizondo-substantiating-documentation", key="OSD-JS-25-F-2554",
            title="OSD/JS FOIA 25-F-2554: \"Substantiating documentation - Elizondo\" (emails, 2017 to 2021)",
            agency=OSD, date="2019-06-05", release_date=None, redacted=1, source_kind="osd-js-foia-wayback",
            description="Emails from June 2019 to June 2021 in which Luis Elizondo sends correspondence he says shows his work on "
                        "UAP up to his 2017 departure, with the 2017 emails he attached, and DoD replies. Released with redactions."),
    3: dict(collection="osd-js-foia", slug="osd-js-foia-22-f-1178-elizondo-screenplay-dopsr", key="OSD-JS-22-F-1178",
            title="OSD/JS FOIA 22-F-1178: prepublication review of the screenplay \"Alone\" submitted by Luis Elizondo (2020)",
            agency="Defense Office of Prepublication and Security Review (DOPSR)", date="2020-11-30", release_date=None, redacted=1,
            source_kind="osd-js-foia-wayback",
            description="DOPSR case 20-SB-0149: the screenplay \"Alone\", submitted for Luis Elizondo on 30 September 2020, cleared "
                        "for public release, with the clearance letter and emails to 3 December 2020. Released with redactions."),
    4: dict(collection="osd-js-foia", slug="osd-js-foia-24-f-1134-mellon-dopsr", key="OSD-JS-24-F-1134",
            title="OSD/JS FOIA 24-F-1134: prepublication review of a Christopher Mellon submission (DOPSR case 24-P-0258, 2024)",
            agency="Defense Office of Prepublication and Security Review (DOPSR)", date="2024-03-01", release_date=None, redacted=1,
            source_kind="osd-js-foia-wayback",
            description="Emails, coordination forms and the DOPSR clearance of 1 March 2024 for material submitted by Christopher "
                        "Mellon; OUSD(I&S) and AARO raised no objection. Clearance is for publication only and is not a finding on "
                        "the material's accuracy. Released with redactions."),
    5: dict(collection="osd-js-foia", slug="osd-js-foia-25-f-1324-mellon-next-step-dopsr", key="OSD-JS-25-F-1324",
            title="OSD/JS FOIA 25-F-1324: prepublication review of Christopher Mellon's article \"The Next Step: UAPs in Space and America's New Sputnik Moment\" (2022)",
            agency="Defense Office of Prepublication and Security Review (DOPSR)", date="2022-07-05", release_date=None, redacted=1,
            source_kind="osd-js-foia-wayback",
            description="DOPSR case 22-S-2014: received 1 June 2022, no objection from USD(I&S) and the Air Force, cleared for open "
                        "publication on 5 July 2022, with related documents to January 2024. Released with redactions."),
    6: dict(collection="osd-js-foia", slug="osd-js-foia-22-f-0381-aoimsg-briefing-cards", key="OSD-JS-22-F-0381",
            title="OSD/JS FOIA 22-F-0381: OSD Public Affairs briefing cards on the establishment of the AOIMSG (November and December 2021)",
            agency="Office of the Assistant to the Secretary of Defense for Public Affairs (OSD(PA))", date="2021-11-23",
            release_date="2023-05-22", redacted=1, source_kind="osd-js-foia-wayback",
            description="Public affairs briefing cards on the Airborne Object Identification and Management Synchronization Group "
                        "(AOIMSG), set up on 23 November 2021 as the successor to the UAP Task Force."),
    7: dict(collection="osd-js-foia", slug="osd-js-foia-22-f-0249-aoimsg-establishment", key="OSD-JS-22-F-0249",
            title="OSD/JS FOIA 22-F-0249: Deputy Secretary of Defense memo establishing the AOIMSG (23 November 2021), with press guidance",
            agency=OSD, date="2021-11-23", release_date="2023-05-16", redacted=1, source_kind="osd-js-foia-wayback",
            description="The Deputy Secretary of Defense's memorandum \"Establishment of the Airborne Object Identification and "
                        "Management Synchronization Group\" of 23 November 2021, with public affairs guidance and media queries to "
                        "December 2021. Released with redactions."),
    8: dict(collection="osd-js-foia", slug="osd-js-foia-24-f-0067-js-genadmin-uap-reporting", key="OSD-JS-24-F-0067",
            title="OSD/JS FOIA 24-F-0067: Joint Staff J3 GENADMIN \"Unidentified Anomalous Phenomena Reporting and Material Disposition\" (19 May 2023)",
            agency="Joint Staff", date="2023-05-19", release_date=None, redacted=1, source_kind="osd-js-foia-wayback",
            description="Joint Staff message (DTG 191452Z May 2023) directing the combatant commands and Services to report UAP and "
                        "transfer related data and material to AARO. The same message is on this site as AARO's FOIA release "
                        "23-F-1423; this is the separate OSD/JS release, whose redactions may differ."),
    9: dict(collection="osd-js-foia", slug="osd-js-foia-24-f-0088-lacatski-manuscript-dopsr", key="OSD-JS-24-F-0088",
            title="OSD/JS FOIA 24-F-0088: prepublication review of James Lacatski's manuscript \"The U.S. Government's Secret UAP/UFO Program: The Beginning\" (2023)",
            agency="Defense Office of Prepublication and Security Review (DOPSR)", date="2023-04-24", release_date=None, redacted=1,
            source_kind="osd-js-foia-wayback",
            description="DOPSR case 22-SB-0151: Lacatski's request of 11 July 2022 and the letter of 24 April 2023 clearing the "
                        "manuscript for public release, with related emails. Clearance does not imply DoD endorsement or factual "
                        "accuracy. Released with redactions."),
    10: dict(collection="osd-js-foia", slug="osd-js-foia-24-f-0894-aaro-phillips-emails", key="OSD-JS-24-F-0894",
             title="OSD/JS FOIA 24-F-0894: public affairs emails on AARO's Historical Record Report and media requests (February to March 2024)",
             agency="Office of the Assistant to the Secretary of Defense for Public Affairs (OSD(PA))", date="2024-02-14",
             release_date=None, redacted=1, source_kind="osd-js-foia-wayback",
             description="Emails from 14 February to 7 March 2024 among OSD Public Affairs, other officials and journalists on the "
                         "release of AARO's Historical Record Report and interview requests for acting director Tim Phillips. "
                         "Released with redactions."),
    11: dict(collection="osd-js-foia", slug="osd-js-foia-22-f-0956-elizondo-video-clearance-emails", key="OSD-JS-22-F-0956",
             title="OSD/JS FOIA 22-F-0956: DoD and DOPSR emails on Luis Elizondo and the clearance of the Navy videos (October 2017 to May 2018)",
             agency=OSD, date="2017-10-21", release_date=None, redacted=1, source_kind="osd-js-foia-wayback",
             description="Emails from October 2017 to May 2018 within OUSD(I) and DOPSR, including a WIRED press request, on whether "
                         "the videos associated with Luis Elizondo were cleared for release. Released with redactions."),
    12: dict(collection="osd-js-foia", slug="osd-js-foia-20-f-1098-new-york-post-aatip-emails", key="OSD-JS-20-F-1098",
             title="OSD/JS FOIA 20-F-1098: New York Post and Pentagon public affairs emails on AATIP and Luis Elizondo (December 2019 to January 2020)",
             agency="Office of the Assistant to the Secretary of Defense for Public Affairs (OSD(PA))", date="2019-12-06",
             release_date=None, redacted=1, source_kind="osd-js-foia-wayback",
             description="Questions from New York Post producer Steven Greenstreet to Pentagon spokesperson Susan Gough about AATIP "
                         "and Luis Elizondo's role, with the replies. Released with redactions."),
    13: dict(collection="osd-js-foia", slug="osd-js-foia-21-f-0299-debrief-uaptf-emails", key="OSD-JS-21-F-0299",
             title="OSD/JS FOIA 21-F-0299: public affairs and media emails on UAP, AATIP, AAWSAP and the UAP Task Force (2020)",
             agency="Office of the Assistant to the Secretary of Defense for Public Affairs (OSD(PA))", date="2020-08-14",
             release_date=None, redacted=1, source_kind="osd-js-foia-wayback",
             description="88 pages of emails among OSD Public Affairs, the Navy and journalists in 2020, including the 14 August 2020 "
                         "announcement of the UAP Task Force and questions from The Debrief. Released with redactions."),
    14: dict(collection="osd-js-foia", slug="osd-js-foia-18-f-0324-elizondo-resignation-memos", key="OSD-JS-18-F-0324",
             title="OSD/JS FOIA 18-F-0324: OUSD(I) memos to the Secretary of Defense on AATIP media reporting and Luis Elizondo's resignation (2017)",
             agency="Office of the Under Secretary of Defense for Intelligence (OUSD(I))", date="2017-10", release_date=None,
             redacted=1, source_kind="osd-js-foia-wayback",
             description="Memos from Garry Reid, Director for Defense Intelligence, answering the Secretary's questions on Luis "
                         "Elizondo's resignation and AATIP media reporting, noting an Air Force OSI inquiry into whether he mishandled "
                         "classified information, with his resignation letters of 3 and 4 October 2017. Released with redactions."),
    15: dict(collection="osd-js-foia", slug="osd-js-foia-ada133326-first-ufo-incident-china", key="OSD-JS-ADA133326",
             title="Foreign Technology Division translation FTD-ID(RS)T-1019-83: \"First UFO Incident for Our Country\" (Long Ruyi, 1983)",
             agency="Foreign Technology Division, U.S. Air Force", date="1983-09-09", release_date=None, redacted=0,
             source_kind="osd-js-foia-wayback",
             description="An edited translation of a Chinese magazine article (Bangtian, no. 4, 1982) on a 24 July 1981 sighting over "
                         "China. Approved for public release; DTIC ADA133326, held in the OSD/JS FOIA reading room."),
    16: dict(collection="osd-js-foia", slug="osd-js-foia-ada034236-bearden-one-human-problem", key="OSD-JS-ADA034236",
             title="Thomas E. Bearden, \"The One Human Problem, Its Solution, and Its Relation to UFO Phenomena\" (1977), DTIC ADA034236",
             agency="Defense Documentation Center (DTIC)", date="1977-01-03", release_date=None, redacted=0,
             source_kind="osd-js-foia-wayback",
             description="A private paper its author sent to the Defense Documentation Center in January 1977 asking that it be added "
                         "to the DDC system; not an official assessment. Held in the OSD/JS FOIA reading room. Copyright Thomas E. "
                         "Bearden; his cover letter gives permission to publish."),
    17: dict(collection="nsa-ufo", slug="nsa-affadavit-yeates", key="affadavit_yeates",
             title="Affidavit of Eugene F. Yeates, Citizens Against Unidentified Flying Objects Secrecy v. NSA (Civil Action No. 80-1562)",
             agency="National Security Agency", date="1980", release_date=None, redacted=1, source_kind="nsa-wayback",
             description="The public affidavit of NSA's Chief, Office of Policy, explaining why NSA withheld its UFO-related "
                         "communications intelligence under FOIA exemptions (b)(1) and (b)(3). The in camera affidavit in the same "
                         "case is a separate record on this site." + PD),
    18: dict(collection="nsa-ufo", slug="nsa-ufo-hypothesis-survival-questions", key="UFO_HYPOTHESIS",
             title="\"UFO Hypothesis and Survival Questions\" (NSA monograph)",
             agency="National Security Agency", date=None, release_date=None, redacted=1, source_kind="nsa-wayback",
             description="An undated NSA monograph weighing the survival implications of the main hypotheses about UFOs, from NSA's "
                         "declassified UFO collection." + PD),
    19: dict(collection="nsa-ufo", slug="nsa-ufos-intelligence-community-blind-spot", key="UFO_IC_BLIND_SPOT",
             title="\"UFO's and the Intelligence Community Blind Spot to Surprise or Deceptive Data\" (NSA)",
             agency="National Security Agency", date=None, release_date=None, redacted=1, source_kind="nsa-wayback",
             description="An undated NSA paper arguing that the human difficulty in processing highly unusual data is a weakness for "
                         "intelligence, from NSA's declassified UFO collection. Released with redactions." + PD),
    20: dict(collection="nsa-ufo", slug="nsa-janap-146-chapter-1", key="janap_146",
             title="JANAP 146, chapter I: communication instructions for reporting vital intelligence sightings (CIRVIS)",
             agency="Joint Communications-Electronics Committee (U.S. and Canada)", date=None, release_date=None, redacted=0,
             source_kind="nsa-wayback",
             description="The U.S. and Canadian procedure for aircrews and others to report sightings of vital intelligence "
                         "importance, including unidentified flying objects; its sample messages cite September 1955. From NSA's "
                         "declassified UFO collection." + PD),
    21: dict(collection="nsa-ufo", slug="nsa-campaigne-extraterrestrial-intelligence", key="extraterrestrial_intelligence",
             title="Howard H. Campaigne, \"Extraterrestrial Intelligence\" (NSA Technical Journal)",
             agency="National Security Agency", date=None, release_date=None, redacted=0, source_kind="nsa-wayback",
             description="An unclassified NSA Technical Journal article posing cipher puzzles framed as radio messages from space, "
                         "following Lambros D. Callimahos's article in Vol. XI, No. 1. Listed in NSA's UFO collection." + PD),
    22: dict(collection="congress-uap", slug="odni-es-2026-00818-nda-waiver-guidance", key="ODNI-ES-2026-00818",
             title="ODNI memorandum ES 2026-00818: \"Preliminary Guidance for Implementation of NDA Waiver\" (2026)",
             agency="Office of the Director of National Intelligence (ODNI)", date="2026-08-01", release_date="2026-08-01",
             redacted=0, source_kind="house-gov",
             description="Memorandum signed by Principal Deputy DNI Aaron Lukas telling Intelligence Community elements that prior "
                         "non-disclosure agreements no longer bar current and former employees and contractors from giving UAP "
                         "information to AARO or the PURSUE task force, and to name a PURSUE designee within 30 days. The scan "
                         "shows no date; the date is when Rep. Eric Burlison published it. Image-only scan, searched through OCR." + PD),
    23: dict(collection="congress-uap", slug="house-oversight-uap-task-force-letter-hegseth-2026-03-31", key="HOGR-UAP-2026-03-31",
             title="House Oversight Task Force on the Declassification of Federal Secrets: letter to Secretary of War Hegseth requesting UAP video files (31 March 2026)",
             agency="U.S. House of Representatives, Committee on Oversight and Government Reform", date="2026-03-31",
             release_date="2026-03-31", redacted=0, source_kind="house-gov",
             description="Letter signed by task force chair Rep. Anna Paulina Luna asking the Department of War for numbered UAP "
                         "video files that whistleblowers told the task force AARO holds. Whether the videos were produced is not "
                         "established by this letter." + PD),
    24: dict(collection="congress-uap", slug="burlison-letter-cia-1996-brazil-2026-07-07", key="BURLISON-CIA-2026-07-07",
             title="Rep. Eric Burlison: letter to CIA Director Ratcliffe on records of the January 1996 Varginha/Campinas, Brazil UAP incident (7 July 2026)",
             agency="U.S. House of Representatives (Rep. Eric Burlison)", date="2026-07-07", release_date="2026-07-08",
             redacted=0, source_kind="house-gov",
             description="Asks the CIA to review and produce to Congress records responsive to CIA FOIA request F-2023-00442 on U.S. "
                         "government flights, transfers of materials and coordination with Brazilian authorities from 14 to 28 "
                         "January 1996." + PD),
    25: dict(collection="congress-uap", slug="burlison-letter-fbi-1996-brazil-2026-05-01", key="BURLISON-FBI-2026-05-01",
             title="Rep. Eric Burlison: letter to FBI Director Patel requesting an assessment and briefing on the January 1996 Varginha/Campinas, Brazil UAP incident (1 May 2026)",
             agency="U.S. House of Representatives (Rep. Eric Burlison)", date="2026-05-01", release_date="2026-07-08",
             redacted=0, source_kind="house-gov",
             description="Asks the FBI to assess possible U.S. government, U.S. person or contractor involvement in the 1996 events, "
                         "preserve records and brief Congress. Published by Rep. Burlison on 8 July 2026." + PD),
    26: dict(collection="congress-uap", slug="burlison-mitre-legislative-interrogatories-2026-05-22", key="BURLISON-MITRE-2026-05-22",
             title="Rep. Eric Burlison: legislative interrogatories to the MITRE Corporation on UAP records (22 May 2026)",
             agency="U.S. House of Representatives (Rep. Eric Burlison)", date="2026-05-22", release_date="2026-05-26",
             redacted=0, source_kind="house-gov",
             description="Letter and interrogatories to MITRE's president and general counsel asking whether MITRE holds UAP, "
                         "recovered-material or crash-retrieval records, and how it complies with rules for federally funded "
                         "research and development centers." + PD),
    27: dict(collection="congress-uap", slug="burlison-press-release-uap-disclosure-amendment-2026-07-22", key="BURLISON-PR-2026-07-22",
             title="Rep. Eric Burlison press release: House adopts his UAP Disclosure Act as an amendment to the FY2027 NDAA (22 July 2026)",
             agency="U.S. House of Representatives (Rep. Eric Burlison)", date="2026-07-22", release_date="2026-07-22",
             redacted=0, source_kind="house-gov-text", html=("House Adopts Burlison Amendment", "now moves to the Senate for consideration."),
             description="The member's press release, kept as plain text. It describes the amendment as it passed the House: a UAP "
                         "Records Collection at the National Archives and an independent, Senate-confirmed review board. The "
                         "amendment's text is not on this site; the release is the member's account." + PD),
    28: dict(collection="other-gov-uap", slug="canada-sky-canada-report-2025", key="CA-OCSA-SKY-CANADA-2025",
             title="Canada, Office of the Chief Science Advisor: \"Management of Public Reporting of Unidentified Aerial Phenomena in Canada: Report of the Sky Canada Project\" (June 2025)",
             agency="Office of the Chief Science Advisor of Canada", date="2025-06", release_date="2025-06", redacted=0,
             source_kind="ised-canada",
             description="The Sky Canada Project's 59-page report on how Canada handles public UAP reports, with recommendations on a "
                         "lead federal department, public reporting, civil-aviation reporting, open data and international "
                         "partnerships. Catalogue no. Iu37-59/2025E-PDF." + GC),
    29: dict(collection="other-gov-uap", slug="canada-srsr-meeting-51-minutes-sky-canada-study", key="CA-SRSR-45-1-51",
             title="Canada's House of Commons, Standing Committee on Science and Research: minutes of meeting 51, agreeing to study the Sky Canada report (26 November 2026)",
             agency="House of Commons of Canada", date="2026-11-26", release_date="2026-11-26", redacted=0,
             source_kind="ca-committee-minutes", html=("Minutes of Proceedings", "Clerk of the committee", ("Expand AllCollapse All", "Webcast")),
             description="The committee's official minutes, kept as plain text. Meeting 51 opened on 3 November and resumed on 26 "
                        "November 2026, when the committee agreed 11 to 0 to Vincent Neil Ho's motion for a four-meeting study of "
                        "the Office of the Chief Science Advisor's Sky Canada report, after rejecting 1 to 10 an amendment to invite "
                        "the Minister of Transport. It asked that office for its briefing materials, consultation records and "
                        "implementation plans. The minutes also cover the committee's other business. Reproduced under the "
                        "Speaker's permission for accurate, non-commercial reproduction; this is not the official version."),
    30: dict(collection="other-gov-uap", slug="uk-onr-foi202601061-unexplained-aerial-incidents", key="UK-ONR-FOI202601061",
             title="UK Office for Nuclear Regulation FOI202601061: unexplained airspace or aerial incidents near regulated nuclear sites (26 January 2026)",
             agency="Office for Nuclear Regulation (UK)", date="2026-01-26", release_date="2026-01-26", redacted=0,
             source_kind="onr-uk-text", html=("Unexplained Airspace or Aerial Incidents Near Regulated Nuclear Sites", "Public Interest Test (PIT)\nN/A"),
             description="ONR's published answer, kept as plain text: asked how many aerial incidents near UK nuclear sites since 2010 "
                         "could not be attributed to known causes, ONR says it holds no such information and found no incident "
                         "whose cause was unidentified." + OGL),
    31: dict(collection="other-gov-uap", slug="scotland-transport-scotland-foi-202600520032-annex", key="UK-TS-FOI-202600520032",
             title="Transport Scotland FOI 202600520032: Scottish Government emails on a UAP enquiry (annex to a partial release, 2026)",
             agency="Transport Scotland (Scottish Government)", date="2025-07-08", release_date="2026-07-02", redacted=1,
             source_kind="gov-scot",
             description="The released annex: Scottish Government emails of 6 to 8 July 2025 on a member of the public's enquiry about "
                         "UAP, concluding that the subject is likely a reserved matter for the Ministry of Defence. Names withheld "
                         "under FOISA s38(1)(b). Image-only scan, searched through OCR." + OGL),
    32: dict(collection="other-gov-uap", slug="uk-ftt-2026-227-curtin-v-ico-mod-uap", key="UKFTT-2026-227-GRC",
             title="Curtin v Information Commissioner and Ministry of Defence [2026] UKFTT 227 (GRC): appeals over MOD UAP requests (13 February 2026)",
             agency="First-tier Tribunal (General Regulatory Chamber), UK", date="2026-02-13", release_date="2026-02-20",
             redacted=0, source_kind="uk-caselaw-text", html=("Neutral Citation Number", "Date: 13 February 2026", ("View download options", "Back to top", "Skip to end")),
             description="The tribunal's decision, kept as plain text. It dismissed both appeals: the MOD could refuse the first "
                         "request on cost grounds (FOIA s12), and could neither confirm nor deny holding information on the UK's "
                         "UAP presentation at a Five Eyes meeting (s23(5)). From The National Archives' Find Case Law; Open "
                         "Justice Licence."),
    33: dict(collection="other-gov-uap", slug="australia-defence-foi-852-25-26-uap-estimates-brief", key="AU-DEFENCE-FOI-852-25-26",
             title="Australian Department of Defence FOI 852/25/26: UAP/UFO Senate Estimates brief SB24-000023 and 2025 emails",
             agency="Department of Defence (Australia)", date="2024-09-19", release_date=None, redacted=1,
             source_kind="defence-au-wayback",
             description="Defence's November 2024 Supplementary Budget Estimates brief on UAP (last updated 19 September 2024), "
                         "noting AARO's finding of no credible evidence of extraterrestrial activity, and a March 2025 email chain. "
                         "Released under FOI with redactions. Commonwealth of Australia copyright; Department of Defence material, "
                         "reproduced unaltered for non-commercial use."),
    34: dict(collection="other-gov-uap", slug="denmark-forsvaret-borris-2025-09-28-reassessment", key="DK-FKO-BORRIS-2026-10-01",
             title="Danish Defence Command: reassessment of the Borris episode of 28 September 2025 (1 October 2026, in Danish)",
             agency="Forsvarskommandoen (Danish Defence Command)", date="2026-10-01", release_date="2026-10-01", redacted=0,
             source_kind="forsvaret-dk",
             description="Corrects the time at which soldiers at the Borris training area fired at one or more flying objects on 28 "
                         "September 2025, so that the shots may have coincided with a civil aircraft passing. It keeps the "
                         "assessment that the objects were probably drones and judges that the aircraft could not have been hit. A "
                         "drone incident, not described as UAP. The site states no reuse terms."),
}
SEFAA = range(35, 56)
SEEN = re.compile(r"(\d{1,2})\s+de\s+(" + "|".join(foreign_gov.MONTHS) + r")\s+(?:de\s+|del\s+)?(\d{4})", re.I)


class Text(html.parser.HTMLParser):
    BLOCK = {"p", "div", "br", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "section", "article", "td", "dt", "dd"}

    def __init__(self):
        super().__init__()
        self.out, self.skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript"):
            self.skip += 1
        elif tag in self.BLOCK:
            self.out.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript"):
            self.skip -= 1
        elif tag in self.BLOCK:
            self.out.append("\n")

    def handle_data(self, data):
        if not self.skip:
            self.out.append(data)


def page_text(path, start, end, drop=()):
    """The official text between the last `start` before `end` and `end`, without the site's own links."""
    p = Text()
    p.feed(path.read_text(encoding="utf-8", errors="replace"))
    lines = [re.sub(r"[ \t\xa0]+", " ", l).strip() for l in "".join(p.out).splitlines()]
    text = "\n".join(l for l in lines if l and l not in drop)
    j = text.rfind(end)
    i = text.rfind(start, 0, j)
    if i < 0 or j < 0:
        raise SystemExit(f"{path.name}: markers not found")
    return text[i:j + len(end)] + "\n"


def pdf_pages(path):
    n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", str(path)], capture_output=True, text=True).stdout)[1])
    out, ocr = [], 0
    for i in range(1, n + 1):
        t = subprocess.run(["pdftotext", "-q", "-layout", "-f", str(i), "-l", str(i), str(path), "-"],
                           capture_output=True, text=True).stdout
        if len(re.sub(r"\s", "", t)) < 40:
            with tempfile.TemporaryDirectory() as tmp:
                subprocess.run(["pdftoppm", "-r", "300", "-gray", "-png", "-f", str(i), "-l", str(i), "-singlefile",
                                str(path), f"{tmp}/p"], check=True)
                t = subprocess.run(["tesseract", f"{tmp}/p.png", "-", "--psm", "1"], capture_output=True, text=True,
                                   env=ENV).stdout
            ocr += 1
        out.append(t)
    engine = ("tesseract" if ocr == n else "text layer in the official PDF" if not ocr else
              f"text layer in the official PDF; tesseract OCR on {ocr} image-only page{'s' if ocr > 1 else ''}")
    return n, out, engine


def sefaa(e, path):
    head = subprocess.run(["pdftotext", "-q", "-l", "2", str(path), "-"], capture_output=True, text=True).stdout
    num = re.search(r"Caso\s*N°?:?\s*(\d{3,4})", head)[1]
    dates = re.findall(r"(\d{2})-(\d{2})-(\d{4})", head)
    reported = f"{dates[0][2]}-{dates[0][1]}-{dates[0][0]}" if dates else None
    rec = foreign_gov.chile({"item_id": num, "saved_as": path.name, "date_on_page": reported}, head)
    rec.pop("_case")
    # SEFAA's 2026 sheets give the sighting date before the "Resumen" label, where foreign_gov.chile() does not look,
    # and sometimes drop the "de" before the year. Take the first such date before the witness's own words.
    if not rec["date"]:
        story = re.split(r"Descripci[oó]n de usuario|Testimoni", head, maxsplit=1)[0]
        m = SEEN.search(story)
        seen = f"{int(m[3]):04d}-{foreign_gov.MONTHS[m[2].lower()]:02d}-{int(m[1]):02d}" if m else None
        if seen and (not reported or seen <= reported):
            rec["date"] = seen
    named = re.search(r"N°(\d+)", path.name)[1]
    if named != num:
        rec["description"] += f" SEFAA published this file as case {named}; the sheet itself is case {num}."
    rec["release_date"] = None
    rec["redacted"] = 0
    rec["source_kind"] = "dgac-sefaa-download"
    rec["page_url"] = "https://sefaa.dgac.gob.cl/2026/12/04/casos-noviembre-2026/"
    return rec


def one(e):
    path = DROP / e["saved_as"]
    data = path.read_bytes()
    sha = hashlib.sha256(data).hexdigest()
    if len(data) != e["bytes"] or sha != e["sha256"]:
        raise SystemExit(f"{e['saved_as']} does not match round6/manifest.json")
    n = e["n"]
    if n in SEFAA:
        rec = sefaa(e, path)
        rec["file_url"] = e["requested_url"]
    else:
        rec = {k: v for k, v in ITEMS[n].items()}
        rec["file_url"] = e["requested_url"]
        rec["page_url"] = (OSDJS_PAGE if rec["collection"] == "osd-js-foia" else NSA_PAGE if rec["collection"] == "nsa-ufo"
                           else e["requested_url"])
    if e["source"] == "wayback":
        rec["archive_url"] = e["final_url"]
    if "html" in rec:
        body = page_text(path, *rec.pop("html"))
        txt = DROP / rec["collection"] / f"{rec['slug']}.txt"
        txt.parent.mkdir(exist_ok=True)
        txt.write_text(body, encoding="utf-8")
        tdata = txt.read_bytes()
        return {**rec, "kind": "text", "file": txt.name, "path": f"{rec['collection']}/{txt.name}",
                "local": os.path.relpath(txt, DROP), "bytes": len(tdata), "sha256": hashlib.sha256(tdata).hexdigest(),
                "pages": None, "source_sha256": sha, "n": n}, \
               {"source": "round6", "name": txt.name, "sha256": hashlib.sha256(tdata).hexdigest(), "pages": 1,
                "engine": "web page", "text": body}
    pages, texts, engine = pdf_pages(path)
    name = rec["slug"] + ".pdf"
    return {**rec, "kind": "pdf", "file": name, "path": f"{rec['collection']}/{name}", "local": e["saved_as"],
            "bytes": len(data), "sha256": sha, "pages": pages, "original_name": Path(e["saved_as"]).name, "n": n}, \
           {"source": "round6", "name": Path(e["saved_as"]).name, "sha256": sha, "pages": pages, "engine": engine,
            "text": "\f".join(texts)}


def main():
    entries = json.loads((DROP / "manifest.json").read_text())
    if sorted(e["n"] for e in entries) != list(range(56)) or any(e["error"] for e in entries):
        raise SystemExit("round6/manifest.json is incomplete")
    with ThreadPoolExecutor(max(1, (os.cpu_count() or 2) - 1)) as pool:
        done = list(pool.map(one, sorted(entries, key=lambda e: e["n"])))
    items = [d[0] for d in done]
    # A SEFAA case already on the site from an earlier publication keeps its record; this version gets "-2".
    taken = {f["slug"] for f in json.loads((SITE / "data" / "site" / "foreign_gov_media.json").read_text())}
    for i in items:
        if i["slug"] in taken:
            i["slug"] += "-2"
            i["key"] += "-2"
            i["title"] += " (2026 re-issue with SEFAA's resolution)"
            i["description"] += " An earlier version of this case sheet is a separate record on this site."
            i["file"] = i["slug"] + ".pdf"
            i["path"] = f"{i['collection']}/{i['file']}"
        taken.add(i["slug"])
    slugs = [i["slug"] for i in items]
    if len(set(slugs)) != len(slugs):
        raise SystemExit("duplicate slugs")
    MANIFEST.write_text(json.dumps(items, indent=1, ensure_ascii=False) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "round6"]
    TEXT.write_text("\n".join(kept + [json.dumps(d[1], ensure_ascii=False) for d in done]) + "\n")
    print(len(items), "items", sum(i["bytes"] for i in items), "bytes")

    if "--upload" in sys.argv:
        import urllib.request
        from r2_put import request
        for f in items:
            mime = "text/plain; charset=utf-8" if f["kind"] == "text" else "application/pdf"
            request("PUT", f["path"], body=(DROP / f["local"]).read_bytes(),
                    headers={"content-type": mime, "cache-control": "public, max-age=31536000, immutable"})
            req = urllib.request.Request(f"https://media.thedisclosureproblem.com/{f['path']}", method="HEAD",
                                         headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as resp:
                if int(resp.headers["Content-Length"]) != f["bytes"]:
                    raise SystemExit(f"{f['path']} size mismatch after upload")
            print("uploaded", f["path"], flush=True)


if __name__ == "__main__":
    main()
