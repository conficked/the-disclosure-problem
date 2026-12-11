#!/usr/bin/env python3
"""Stream the 32 reachable Duet research lead PDFs into R2 and write site/data/site/duet_leads_media.json.

19 files are fetched live from their official government URLs; 13 files on hosts that refuse
automated requests (esd.whs.mil and media.defense.gov) are fetched from SHA-1 verified Internet
Archive captures of their official URLs. Each PDF is downloaded to a temporary staging directory,
verified, uploaded to R2, checked via HEAD on media.thedisclosureproblem.com, and deleted locally
before moving to the next file.

Usage: python3 -I scripts/ingest_duet_leads.py [--upload]
"""
import base64
import hashlib
import json
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
STAGE = ROOT.parent / "uap-media-staging" / "duet-leads"
MANIFEST = SITE / "data" / "site" / "duet_leads_media.json"
TEXT = SITE / "data" / "site" / "ocr_text.jsonl"
UA = "UAP-records-archive/1.0 (research compilation)"

LEADS = [
    # --- congress-hearings (1, live govinfo.gov) ---
    {
        "collection": "congress-hearings",
        "slug": "hearing-1966-04-05-house-armed-services-ufo",
        "key": "CHRG-89hhrg50066O",
        "title": "Unidentified Flying Objects: Hearing Before the House Committee on Armed Services (April 5, 1966, Document No. 55)",
        "agency": "U.S. House of Representatives, Committee on Armed Services",
        "date": "1966-04-05",
        "description": "Full transcript of the April 5, 1966 House Armed Services Committee hearing on UFOs (89th Congress, 2nd session, Document No. 55), with testimony from Secretary of the Air Force Harold Brown, Dr. J. Allen Hynek, and Maj. Hector Quintanilla.",
        "file": "chrg-89hhrg50066o-1966-ufo-hearing.pdf",
        "path": "hearings/chrg-89hhrg50066o-1966-ufo-hearing.pdf",
        "file_url": "https://www.govinfo.gov/content/pkg/CHRG-89hhrg50066O/pdf/CHRG-89hhrg50066O.pdf",
        "page_url": "https://www.govinfo.gov/app/details/CHRG-89hhrg50066O",
        "source_kind": "govinfo-gov",
    },
    # --- faa-uap (5, live faa.gov) ---
    {
        "collection": "faa-uap",
        "slug": "faa-notice-n-jo-7110-800-uap-reports",
        "key": "FAA-N-JO-7110.800",
        "title": "FAA Notice N JO 7110.800: Unidentified Anomalous Phenomena (UAP) Reports",
        "agency": "Federal Aviation Administration",
        "date": "2025-09-12",
        "description": "Air Traffic Organization notice effective October 26, 2025 amending Order JO 7110.65 paragraphs 1-2-6 and 9-8-1 to establish formal UAP reporting procedures for air traffic controllers.",
        "file": "faa-n-jo-7110-800-uap-reports.pdf",
        "path": "faa/faa-n-jo-7110-800-uap-reports.pdf",
        "file_url": "https://www.faa.gov/documentLibrary/media/Notice/2025-09-12_Notice_N7110.800_Unidentied_Anomalous_Phenomena_%28UAP%29_Reports_FINAL.pdf",
        "page_url": "https://www.faa.gov/documentLibrary/media/Notice/2025-09-12_Notice_N7110.800_Unidentied_Anomalous_Phenomena_%28UAP%29_Reports_FINAL.pdf",
        "source_kind": "faa-gov",
    },
    {
        "collection": "faa-uap",
        "slug": "faa-notice-n-jo-7210-970-uap-activity",
        "key": "FAA-N-JO-7210.970",
        "title": "FAA Notice N JO 7210.970: Unidentified Anomalous Phenomena (UAP) Activity",
        "agency": "Federal Aviation Administration",
        "date": "2025-09-25",
        "description": "Air Traffic Organization facility operations notice effective October 26, 2025 establishing UAP activity reporting procedures for air traffic facilities.",
        "file": "faa-n-jo-7210-970-uap-activity.pdf",
        "path": "faa/faa-n-jo-7210-970-uap-activity.pdf",
        "file_url": "https://www.faa.gov/documentLibrary/media/Notice/2025-09-25_Notice_N7210.970_Unidentied_Anomalous_Phenomena_%28UAP%29_Activity_FINAL.pdf",
        "page_url": "https://www.faa.gov/documentLibrary/media/Notice/2025-09-25_Notice_N7210.970_Unidentied_Anomalous_Phenomena_%28UAP%29_Activity_FINAL.pdf",
        "source_kind": "faa-gov",
    },
    {
        "collection": "faa-uap",
        "slug": "faa-order-jo-7110-65bb-chg-2",
        "key": "FAA-JO-7110.65BB-CHG2",
        "title": "FAA Order JO 7110.65BB Change 2 (Air Traffic Control): Chapter 9 Section 8, UAP Reports",
        "agency": "Federal Aviation Administration",
        "date": "2026-01-22",
        "description": "Change 2 to FAA Order JO 7110.65BB (Air Traffic Control), retitling Chapter 9 Section 8 to Unidentified Anomalous Phenomena (UAP) Reports (paragraph 9-8-1).",
        "file": "faa-jo-7110-65bb-chg-2.pdf",
        "path": "faa/faa-jo-7110-65bb-chg-2.pdf",
        "file_url": "https://www.faa.gov/documentLibrary/media/Order/7110.65BB_Chg_2_dtd_1-22-26.pdf",
        "page_url": "https://www.faa.gov/documentLibrary/media/Order/7110.65BB_Chg_2_dtd_1-22-26.pdf",
        "source_kind": "faa-gov",
    },
    {
        "collection": "faa-uap",
        "slug": "faa-order-jo-7210-3ee-chg-2",
        "key": "FAA-JO-7210.3EE-CHG2",
        "title": "FAA Order JO 7210.3EE Change 2 (Facility Operation and Administration): para 4-7-4 UAP Reports",
        "agency": "Federal Aviation Administration",
        "date": "2026-01-22",
        "description": "Change 2 to FAA Order JO 7210.3EE (Facility Operation and Administration), updating paragraph 4-7-4 for Unidentified Anomalous Phenomena (UAP) Reports.",
        "file": "faa-jo-7210-3ee-chg-2.pdf",
        "path": "faa/faa-jo-7210-3ee-chg-2.pdf",
        "file_url": "https://www.faa.gov/documentLibrary/media/Order/7210.3EE_Chg_2_dtd_1-22-26_Final.pdf",
        "page_url": "https://www.faa.gov/documentLibrary/media/Order/7210.3EE_Chg_2_dtd_1-22-26_Final.pdf",
        "source_kind": "faa-gov",
    },
    {
        "collection": "faa-uap",
        "slug": "faa-aim-chg-2-2026-01-22",
        "key": "FAA-AIM-CHG2-2026",
        "title": "FAA Aeronautical Information Manual (AIM) Change 2: para 7-7-4 UAP Reports",
        "agency": "Federal Aviation Administration",
        "date": "2026-01-22",
        "description": "Change 2 to the FAA Aeronautical Information Manual (AIM), retitling paragraph 7-7-4 to Unidentified Anomalous Phenomena (UAP) Reports.",
        "file": "faa-aim-chg-2-2026-01-22.pdf",
        "path": "faa/faa-aim-chg-2-2026-01-22.pdf",
        "file_url": "https://www.faa.gov/air_traffic/publications/media/AIM_Chg2_dtd_1-22-26.pdf",
        "page_url": "https://www.faa.gov/air_traffic/publications/media/AIM_Chg2_dtd_1-22-26.pdf",
        "source_kind": "faa-gov",
    },
    # --- nasa-uap (4 live science.nasa.gov + 1 Wayback esd.whs.mil) ---
    {
        "collection": "nasa-uap",
        "slug": "nasa-uap-independent-study-team-final-report",
        "key": "NASA-UAPIST-FINAL-2023",
        "title": "NASA Unidentified Anomalous Phenomena Independent Study Team Report",
        "agency": "NASA Science Mission Directorate",
        "date": "2023-09-14",
        "description": "Final report of the NASA UAP Independent Study Team, chaired by Dr. David Spergel, recommending a scientific roadmap for NASA's role in UAP data collection and analysis.",
        "file": "nasa-uap-independent-study-team-final-report.pdf",
        "path": "nasa/nasa-uap-independent-study-team-final-report.pdf",
        "file_url": "https://science.nasa.gov/wp-content/uploads/2023/09/uap-independent-study-team-final-report.pdf",
        "page_url": "https://science.nasa.gov/uap/",
        "source_kind": "nasa-gov",
    },
    {
        "collection": "nasa-uap",
        "slug": "nasa-uap-ist-terms-of-reference",
        "key": "NASA-UAPIST-TOR-2023",
        "title": "NASA UAP Independent Study Team Terms of Reference (Signed)",
        "agency": "NASA Science Mission Directorate",
        "date": "2023-04",
        "description": "Signed Terms of Reference establishing the charter, scope, and deliverables of the NASA Unidentified Aerial Phenomena Independent Study Team (signed by Karen St. Germain, Daniel Evans, and Thomas Zurbuchen).",
        "file": "nasa-uap-ist-terms-of-reference.pdf",
        "path": "nasa/nasa-uap-ist-terms-of-reference.pdf",
        "file_url": "https://science.nasa.gov/wp-content/uploads/2023/04/UAPISTTermsofReference_Signed.pdf",
        "page_url": "https://science.nasa.gov/uap/",
        "source_kind": "nasa-gov",
    },
    {
        "collection": "nasa-uap",
        "slug": "nasa-uap-ist-public-meeting-agenda-2023-05-31",
        "key": "NASA-UAPIST-AGENDA-2023",
        "title": "NASA UAP Independent Study Team Public Meeting Agenda (May 31, 2023)",
        "agency": "NASA Science Mission Directorate",
        "date": "2023-05-31",
        "description": "Public meeting agenda for the May 31, 2023 NASA UAP Independent Study Team session, including presentations from AARO and the FAA.",
        "file": "nasa-uap-ist-public-meeting-agenda-2023-05-31.pdf",
        "path": "nasa/nasa-uap-ist-public-meeting-agenda-2023-05-31.pdf",
        "file_url": "https://science.nasa.gov/wp-content/uploads/2024/01/public-meeting-agenda-tagged.pdf",
        "page_url": "https://science.nasa.gov/uap/",
        "source_kind": "nasa-gov",
    },
    {
        "collection": "nasa-uap",
        "slug": "nasa-uap-ist-federal-register-88-fr-31038",
        "key": "NASA-88FR31038",
        "title": "Federal Register Notice 88 FR 31038: Earth Science Advisory Committee; UAP Independent Study Team Meeting",
        "agency": "NASA",
        "date": "2023-05-15",
        "description": "Federal Register meeting notice (88 FR 31038, FR Doc. 2023-10219) announcing the May 31, 2023 public meeting of the NASA UAP Independent Study Team.",
        "file": "nasa-88-fr-31038-uapist-meeting.pdf",
        "path": "nasa/nasa-88-fr-31038-uapist-meeting.pdf",
        "file_url": "https://science.nasa.gov/wp-content/uploads/2024/01/frn-uapist-public-meeting-tagged.pdf",
        "page_url": "https://science.nasa.gov/uap/",
        "source_kind": "nasa-gov",
    },
    {
        "collection": "nasa-uap",
        "slug": "nasa-info-sheet-78-1-ufos",
        "key": "NASA-INFO-78-1",
        "title": "NASA Information Sheet 78-1: Unidentified Flying Objects (February 1978)",
        "agency": "NASA Headquarters, Office of External Relations",
        "date": "1978-02-01",
        "description": "NASA Office of External Relations information sheet 78-1 explaining NASA's policy on UFO reports and its response to the White House request to consider UFO research, archived in the OSD/JS FOIA reading room.",
        "file": "nasa-info-sheet-78-1-ufos.pdf",
        "path": "nasa/nasa-info-sheet-78-1-ufos.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/nasa_u1.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20221113172204",
        "digest": "T3LZDFBFWFAQJNGL77IGAEPBUE2JSP7U",
    },
    # --- foia (5 live energy.gov + 1 Wayback media.defense.gov) ---
    {
        "collection": "foia",
        "slug": "dodig-grusch-interview-work-paper-foia",
        "key": "DODIG-GRUSCH-FOIA-2024",
        "title": "DoD OIG FOIA Release: Interview Work Paper of Maj. David Grusch (Evaluation D2021-DEV0SN-0116.000)",
        "agency": "DoD Office of Inspector General",
        "date": "2021-06-12",
        "release_date": "2024-01-25",
        "description": "Redacted DoD Office of Inspector General interview work paper and slides from its 2021 interview of Maj. David Grusch for the DoD UAP evaluation (D2021-DEV0SN-0116.000), released under FOIA on January 25, 2024.",
        "file": "dodig-grusch-interview-work-paper.pdf",
        "path": "foia/dodig-grusch-interview-work-paper.pdf",
        "file_url": "https://media.defense.gov/2024/Jan/25/2003381254/-1/-1/1/UAP-RELATED%20RECORDS%20FOIA%20RELEASE.PDF",
        "page_url": "https://www.dodig.mil/FOIA/FOIA-Reading-Room/",
        "source_kind": "dodig-wayback",
        "capture": "20261201012825",
        "digest": "5QC4AKKM5RJUOJZFS44X63WQFJJ6LLVL",
    },
    {
        "collection": "foia",
        "slug": "doe-oha-fia-27-0002-warfel",
        "key": "DOE-FIA-27-0002",
        "title": "DOE FOIA Appeal Decision FIA-27-0002: Matter of Kyle Warfel (Office of Intelligence and Counterintelligence UAP Search)",
        "agency": "Department of Energy, Office of Hearings and Appeals",
        "date": "2026-10-29",
        "description": "Department of Energy Office of Hearings and Appeals FOIA appeal decision regarding a search by the Office of Intelligence and Counterintelligence for UFO/UAP counterintelligence records (2010 to 2025).",
        "file": "doe-fia-27-0002.pdf",
        "path": "foia/doe-fia-27-0002.pdf",
        "file_url": "https://www.energy.gov/sites/default/files/2026-11/FIA-27-0002.pdf",
        "page_url": "https://www.energy.gov/sites/default/files/2026-11/FIA-27-0002.pdf",
        "source_kind": "energy-gov",
    },
    {
        "collection": "foia",
        "slug": "doe-oha-fia-26-0026-fatigante",
        "key": "DOE-FIA-26-0026",
        "title": "DOE FOIA Appeal Decision FIA-26-0026: Matter of Kyle Fatigante (UAP and UFO Search)",
        "agency": "Department of Energy, Office of Hearings and Appeals",
        "date": "2026-04-16",
        "description": "Department of Energy Office of Hearings and Appeals FOIA appeal decision reviewing search adequacy for records matching UAP and UFO terms.",
        "file": "doe-fia-26-0026.pdf",
        "path": "foia/doe-fia-26-0026.pdf",
        "file_url": "https://www.energy.gov/sites/default/files/2026-04/FIA-26-0026.pdf",
        "page_url": "https://www.energy.gov/sites/default/files/2026-04/FIA-26-0026.pdf",
        "source_kind": "energy-gov",
    },
    {
        "collection": "foia",
        "slug": "doe-oha-fia-25-0008-slaughter",
        "key": "DOE-FIA-25-0008",
        "title": "DOE FOIA Appeal Decision FIA-25-0008: Matter of Dustin Slaughter (UAP and UFO Records)",
        "agency": "Department of Energy, Office of Hearings and Appeals",
        "date": "2024-12-06",
        "description": "Department of Energy Office of Hearings and Appeals FOIA appeal decision in Matter of Dustin Slaughter concerning UAP and UFO records.",
        "file": "doe-fia-25-0008.pdf",
        "path": "foia/doe-fia-25-0008.pdf",
        "file_url": "https://www.energy.gov/sites/default/files/2024-12/FIA-25-0008.pdf",
        "page_url": "https://www.energy.gov/sites/default/files/2024-12/FIA-25-0008.pdf",
        "source_kind": "energy-gov",
    },
    {
        "collection": "foia",
        "slug": "doe-oha-fia-24-0015-slaughter",
        "key": "DOE-FIA-24-0015",
        "title": "DOE FOIA Appeal Decision FIA-24-0015: Matter of Dustin Slaughter (UAP Disclosure Act of 2023 Records)",
        "agency": "Department of Energy, Office of Hearings and Appeals",
        "date": "2024-03-12",
        "description": "Department of Energy Office of Hearings and Appeals FOIA appeal decision in Matter of Dustin Slaughter regarding records under the UAP Disclosure Act of 2023.",
        "file": "doe-fia-24-0015.pdf",
        "path": "foia/doe-fia-24-0015.pdf",
        "file_url": "https://www.energy.gov/sites/default/files/2024-03/FIA-24-0015.pdf",
        "page_url": "https://www.energy.gov/sites/default/files/2024-03/FIA-24-0015.pdf",
        "source_kind": "energy-gov",
    },
    {
        "collection": "foia",
        "slug": "doe-oha-fia-24-0038-sangillo",
        "key": "DOE-FIA-24-0038",
        "title": "DOE FOIA Appeal Decision FIA-24-0038: Matter of Nick Sangillo (2015 Pantex UAP Incursion)",
        "agency": "Department of Energy, Office of Hearings and Appeals",
        "date": "2024-07-16",
        "description": "Department of Energy Office of Hearings and Appeals FOIA appeal decision concerning NNSA records on the 2015 Pantex nuclear facility UAP incursion.",
        "file": "doe-fia-24-0038.pdf",
        "path": "foia/doe-fia-24-0038.pdf",
        "file_url": "https://www.energy.gov/sites/default/files/2024-07/FIA-24-0038.pdf",
        "page_url": "https://www.energy.gov/sites/default/files/2024-07/FIA-24-0038.pdf",
        "source_kind": "energy-gov",
    },
    # --- congress-record (2 live amendments-rules.house.gov) ---
    {
        "collection": "congress-record",
        "slug": "house-ndaa-rcp-119-33-burlison-087-revised",
        "key": "BURLIS-087-1044-REV",
        "title": "House Rules Committee Print 119-33 Amendment (Burlison, Rules #1044 Revised): UAP Records Collection and Review Board",
        "agency": "U.S. House of Representatives, Committee on Rules",
        "date": "2026-07-15",
        "description": "Revised amendment (BURLIS_087, Rules #1044 Revised) offered by Rep. Eric Burlison to Rules Committee Print 119-33 adding a new Subtitle C for a UAP Records Collection at NARA and Review Board.",
        "file": "burlis-087-rcp-119-33-revised.pdf",
        "path": "crec/burlis-087-rcp-119-33-revised.pdf",
        "file_url": "https://amendments-rules.house.gov/amendments/BURLIS_087_xml260717152417711.pdf",
        "page_url": "https://amendments-rules.house.gov/amendments/BURLIS_087_xml260717152417711.pdf",
        "source_kind": "house-gov",
    },
    {
        "collection": "congress-record",
        "slug": "house-ndaa-rcp-119-33-burlison-087-original",
        "key": "BURLIS-087-ORIG",
        "title": "House Rules Committee Print 119-33 Amendment (Burlison, Original Submission): UAP Records Collection and Review Board",
        "agency": "U.S. House of Representatives, Committee on Rules",
        "date": "2026-06-18",
        "description": "Original amendment submission (BURLIS_087) offered by Rep. Eric Burlison to Rules Committee Print 119-33 proposing a UAP Records Collection, Review Board, and repeal of FY2024 NDAA Title XVIII Subtitle C.",
        "file": "burlis-087-rcp-119-33-original.pdf",
        "path": "crec/burlis-087-rcp-119-33-original.pdf",
        "file_url": "https://amendments-rules.house.gov/amendments/BURLIS_087_xml260618163721471.pdf",
        "page_url": "https://amendments-rules.house.gov/amendments/BURLIS_087_xml260618163721471.pdf",
        "source_kind": "house-gov",
    },
    # --- fbi-vault (1 live vault.fbi.gov) ---
    {
        "collection": "fbi-vault",
        "slug": "fbi-vault-project-blue-book-part-01",
        "key": "FBI-BLUEBOOK-01",
        "title": "FBI Vault: Project Blue Book (UFO), Part 1 of 1",
        "agency": "Federal Bureau of Investigation",
        "date": "1977",
        "description": "FBI Vault file on Project Blue Book (1977 to 1989), containing a 1977 U.S. Air Force letter to the FBI with its UFO Fact Sheet, 1989 correspondence, and FBI Director William Sessions's reply.",
        "file": "fbi-project-blue-book-part-01.pdf",
        "path": "fbi/fbi-project-blue-book-part-01.pdf",
        "file_url": "https://vault.fbi.gov/Project%20Blue%20Book%20%28UFO%29%20/Project%20Blue%20Book%20%28UFO%29%20part%201%20of%201",
        "page_url": "https://vault.fbi.gov/Project%20Blue%20Book%20%28UFO%29%20",
        "source_kind": "fbi-vault",
    },
    # --- cia-ufo (1 live cia.gov) ---
    {
        "collection": "cia-ufo",
        "slug": "cia-csi-haines-study-of-ufos-1947-90",
        "key": "CIA-CSI-HAINES-1997",
        "title": "CIA's Role in the Study of UFOs, 1947-90 (Studies in Intelligence, Gerald K. Haines)",
        "agency": "Central Intelligence Agency, Center for the Study of Intelligence",
        "date": "1997",
        "description": "Official CIA Center for the Study of Intelligence historical monograph by Gerald K. Haines reviewing the CIA's involvement with UFO investigations from 1947 through 1990, including the Robertson Panel and U-2/A-12 reconnaissance programs.",
        "file": "cia-csi-haines-study-of-ufos-1947-90.pdf",
        "path": "cia/cia-csi-haines-study-of-ufos-1947-90.pdf",
        "file_url": "https://www.cia.gov/resources/csi/static/Investigation-of-UFOs.pdf",
        "page_url": "https://www.cia.gov/resources/csi/studies-in-intelligence/",
        "source_kind": "cia-gov",
    },
    # --- official-reports (4 Wayback esd.whs.mil) ---
    {
        "collection": "official-reports",
        "slug": "report-usaf-roswell-case-closed-1997",
        "key": "USAF-ROSWELL-1997",
        "title": "The Roswell Report: Case Closed (U.S. Air Force, 1997)",
        "agency": "Headquarters, U.S. Air Force",
        "date": "1997",
        "description": "The U.S. Air Force's 1997 follow-up report attributing alleged alien body accounts from the 1947 Roswell incident to high-altitude anthropometric test dummies and military accidents, archived in the OSD/JS FOIA reading room.",
        "file": "usaf-roswell-report-case-closed-1997.pdf",
        "path": "reports/usaf-roswell-report-case-closed-1997.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/RoswellReportCaseClosed.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20261207030410",
        "digest": "G3MKLQRMYES3NXOA6DUWFG26J27BJKYT",
    },
    {
        "collection": "official-reports",
        "slug": "report-nas-review-colorado-ufo-1969",
        "key": "NAS-COLORADO-1969",
        "title": "Review of the University of Colorado Report on Unidentified Flying Objects (National Academy of Sciences, 1969)",
        "agency": "National Academy of Sciences",
        "date": "1969",
        "description": "The National Academy of Sciences panel's 1969 independent review endorsing the methodology and conclusions of the University of Colorado (Condon) UFO study, archived in the OSD/JS FOIA reading room.",
        "file": "nas-review-colorado-report-1969.pdf",
        "path": "reports/nas-review-colorado-report-1969.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/nas_re1.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20260419174506",
        "digest": "VTRNRFWYC7X6NF6W6I2FWIFAD3S43326",
    },
    {
        "collection": "official-reports",
        "slug": "report-onr-philadelphia-experiment-ufos",
        "key": "ONR-PHILADELPHIA-UFO",
        "title": "Office of Naval Research Information Sheet: Philadelphia Experiment; UFOs",
        "agency": "Office of Naval Research",
        "date": None,
        "description": "Office of Naval Research public information sheet addressing inquiries about the Philadelphia Experiment and UFOs, archived in the OSD/JS FOIA reading room.",
        "file": "onr-philadelphia-experiment-ufos.pdf",
        "path": "reports/onr-philadelphia-experiment-ufos.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/onr_ph1.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20261210093445",
        "digest": "RNLK4CIOU2J6GXDF7U2VLQQCLCDBSM47",
    },
    {
        "collection": "official-reports",
        "slug": "report-halt-memo-unexplained-lights-rendlesham",
        "key": "USAF-HALT-MEMO-1981",
        "title": "RAF Bentwaters/Woodbridge Memorandum: \"Unexplained Lights\" (Lt. Col. Charles I. Halt, Rendlesham Forest)",
        "agency": "U.S. Air Force, RAF Bentwaters/Woodbridge",
        "date": "1981-01-13",
        "description": "Memorandum signed by Lt. Col. Charles I. Halt, Deputy Base Commander at RAF Woodbridge, reporting unexplained lights in Rendlesham Forest in late December 1980, archived in the OSD/JS FOIA reading room.",
        "file": "halt-memo-unexplained-lights-rendlesham.pdf",
        "path": "reports/halt-memo-unexplained-lights-rendlesham.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/dep_ba1.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20240712011026",
        "digest": "EIPKJ4KAKGUWGCMWDXPSLVJX4UJAU2KG",
    },
    # --- osd-js-foia (7 Wayback esd.whs.mil) ---
    {
        "collection": "osd-js-foia",
        "slug": "osd-js-foia-24-f-0893-aaro-press-briefing",
        "key": "OSD-JS-24-F-0893",
        "title": "OSD/JS FOIA 24-F-0893: Documents Related to AARO Press Briefing (March 6, 2024)",
        "agency": "Office of the Secretary of Defense (OSD/JS FOIA)",
        "date": "2024-03-06",
        "description": "OSD/JS FOIA reading room release 24-F-0893 containing documents related to AARO's March 6, 2024 press briefing on Historical Record Report Volume 1.",
        "file": "osd-js-24-f-0893-aaro-press-briefing.pdf",
        "path": "osd-js-foia/osd-js-24-f-0893-aaro-press-briefing.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/24-F-0893_Docs_Related_to_AARO_Press_Briefing_3-6-2004.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20260820204410",
        "digest": "FXAIKKEY7J2QCDEA6LZVX5N6IYMWYBB6",
    },
    {
        "collection": "osd-js-foia",
        "slug": "osd-js-foia-24-f-0489-uapx-briefing-aaro",
        "key": "OSD-JS-24-F-0489",
        "title": "OSD/JS FOIA 24-F-0489: Scheduled Briefing to AARO by UAPx (February 2, 2023)",
        "agency": "Office of the Secretary of Defense (OSD/JS FOIA)",
        "date": "2023-02-02",
        "description": "OSD/JS FOIA reading room release 24-F-0489 documenting a scheduled briefing to AARO by UAPx on February 2, 2023.",
        "file": "osd-js-24-f-0489-uapx-briefing-aaro.pdf",
        "path": "osd-js-foia/osd-js-24-f-0489-uapx-briefing-aaro.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/24-F-0489_Doc001_Scheduled_Briefing_to_AARO_by_UAPx_02Feb2023.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20260503213826",
        "digest": "WNONJEQQQXOR5PB3BAZBD3KWNXDYUSXK",
    },
    {
        "collection": "osd-js-foia",
        "slug": "osd-js-foia-18-f-0724-dopsr-russo-part-3",
        "key": "OSD-JS-18-F-0724-P3",
        "title": "OSD/JS FOIA 18-F-0724: DOPSR Request (Attn. Russo), Part 3",
        "agency": "Office of the Secretary of Defense (OSD/JS FOIA)",
        "date": "2018",
        "description": "OSD/JS FOIA reading room release 18-F-0724, Part 3 of records relating to a Defense Office of Prepublication and Security Review (DOPSR) request.",
        "file": "osd-js-18-f-0724-dopsr-russo-part-3.pdf",
        "path": "osd-js-foia/osd-js-18-f-0724-dopsr-russo-part-3.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/18-F-0724_ATTN_Russo_DOPSR_Request_Part%203.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20250216064954",
        "digest": "NPDQRREFD2H4PSOK4MHM5GUEZ4AYX4ME",
    },
    {
        "collection": "osd-js-foia",
        "slug": "osd-js-foia-nmcc-afb-penetration-1975-1976",
        "key": "OSD-JS-NMCC-1975",
        "title": "NMCC Memoranda and Message Traffic: AFB Penetrations and Unidentified Aerial Objects (1975-1976)",
        "agency": "Joint Staff, National Military Command Center (NMCC)",
        "date": "1975-10-29",
        "description": "National Military Command Center memoranda for record, Deputy Director for Operations updates, and message traffic (October 1975 to January 1976, plus a September 1976 Iran item) on unidentified helicopters and aerial objects near Loring, Wurtsmith, Malmstrom, Grand Forks, Cannon, and Eglin AFBs and Fort Ritchie.",
        "file": "osd-js-nmcc-afb-penetration-1975-1976.pdf",
        "path": "osd-js-foia/osd-js-nmcc-afb-penetration-1975-1976.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/assort1.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20260518062248",
        "digest": "IKFUUVPQ2TPHFMLX25CVNOOARY6NA2YD",
    },
    {
        "collection": "osd-js-foia",
        "slug": "osd-js-foia-usaf-terminate-blue-book-1969",
        "key": "OSD-JS-BLUEBOOK-TERM-1969",
        "title": "Department of the Air Force News Release No. 1077-69: \"Air Force to Terminate Project 'Blue Book'\" (December 17, 1969)",
        "agency": "Department of the Air Force, Office of Information",
        "date": "1969-12-17",
        "description": "Official December 17, 1969 Department of the Air Force news release (No. 1077-69) announcing Secretary Robert C. Seamans Jr.'s decision to terminate Project Blue Book, archived in the OSD/JS FOIA reading room.",
        "file": "osd-js-usaf-terminate-blue-book-1969.pdf",
        "path": "osd-js-foia/osd-js-usaf-terminate-blue-book-1969.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/asdpa1.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20221218190107",
        "digest": "MLDJCVGDNDDN2ZXNORF75RVJFTLFAD2F",
    },
    {
        "collection": "osd-js-foia",
        "slug": "osd-js-foia-usaf-ufo-fact-sheet-1985",
        "key": "OSD-JS-USAF-FACT-1985",
        "title": "U.S. Air Force (AFSINC) UFO Fact Sheet (August 11, 1985)",
        "agency": "U.S. Air Force",
        "date": "1985-08-11",
        "description": "August 1985 U.S. Air Force Service Information and News Center (AFSINC) UFO Fact Sheet summarizing the Air Force's post-Blue Book position, archived in the OSD/JS FOIA reading room.",
        "file": "osd-js-usaf-ufo-fact-sheet-1985.pdf",
        "path": "osd-js-foia/osd-js-usaf-ufo-fact-sheet-1985.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/afUFOsandUAPsf1.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20231116155927",
        "digest": "IKCWR6UFDKCFNDSQARK2VJYNEHORZOHY",
    },
    {
        "collection": "osd-js-foia",
        "slug": "osd-js-foia-usaf-ufo-fact-sheet-2d-af",
        "key": "OSD-JS-USAF-FACT-2DAF",
        "title": "Department of the Air Force UFO Fact Sheet (2d_af_1.pdf)",
        "agency": "Department of the Air Force",
        "date": None,
        "description": "Department of the Air Force UFO Fact Sheet summarizing Project Blue Book statistics and conclusions, archived in the OSD/JS FOIA reading room.",
        "file": "osd-js-usaf-ufo-fact-sheet-2d-af.pdf",
        "path": "osd-js-foia/osd-js-usaf-ufo-fact-sheet-2d-af.pdf",
        "file_url": "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/UFOsandUAPs/2d_af_1.pdf",
        "page_url": "https://www.esd.whs.mil/FOID/Reading-Room/Reading-Room-List_2/UFOsandUAPs/",
        "source_kind": "osd-js-foia-wayback",
        "capture": "20261121060542",
        "digest": "ALMLAJ6TFASUOELBWWI3YLABUS3QROO7",
    },
]


def fetch_one(r):
    path = STAGE / r["file"]
    if "capture" in r:
        url = f"https://web.archive.org/web/{r['capture']}id_/{r['file_url']}"
    else:
        url = r["file_url"]
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=300) as resp:
        data = resp.read()
    if not data.startswith(b"%PDF-"):
        raise SystemExit(f"{r['file']} is not a PDF (starts with {data[:16]!r})")
    if "digest" in r:
        actual = base64.b32encode(hashlib.sha1(data).digest()).decode()
        if actual != r["digest"]:
            raise SystemExit(f"{r['file']} SHA-1 mismatch: got {actual}, expected {r['digest']}")
    path.write_bytes(data)
    return path, data


def upload_and_verify(path, item):
    subprocess.run(
        [
            "npx", "wrangler", "r2", "object", "put",
            f"uap-records-media/{item['path']}",
            "--file", str(path),
            "--content-type", "application/pdf",
            "--cache-control", "public, max-age=31536000, immutable",
            "--remote",
        ],
        cwd=SITE,
        check=True,
        capture_output=True,
    )
    req = urllib.request.Request(
        f"https://media.thedisclosureproblem.com/{item['path']}",
        method="HEAD",
        headers={"User-Agent": UA},
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        cl = int(resp.headers["Content-Length"])
        if cl != item["bytes"]:
            raise SystemExit(f"{item['path']} size mismatch after R2 upload: {cl} != {item['bytes']}")


def main():
    do_upload = "--upload" in sys.argv
    STAGE.mkdir(parents=True, exist_ok=True)
    out, texts = [], []
    try:
        for i, r in enumerate(LEADS, 1):
            path, data = fetch_one(r)
            try:
                info = subprocess.run(["pdfinfo", str(path)], capture_output=True, text=True, check=True).stdout
                pages = int(next(l.split()[-1] for l in info.splitlines() if l.startswith("Pages:")))
                text = subprocess.run(["pdftotext", str(path), "-"], capture_output=True, text=True).stdout
                sha = hashlib.sha256(data).hexdigest()
                item = {k: v for k, v in r.items() if k not in ("digest",)} | {
                    "bytes": len(data),
                    "sha256": sha,
                    "pages": pages,
                }
                if "capture" in r:
                    item["archive_url"] = f"https://web.archive.org/web/{r['capture']}/{r['file_url']}"
                if do_upload:
                    upload_and_verify(path, item)
                out.append(item)
                if len(text.strip()) >= 50:
                    texts.append({
                        "source": "duet-lead",
                        "name": r["file"],
                        "sha256": sha,
                        "pages": pages,
                        "engine": "text layer in the official PDF",
                        "text": text,
                    })
                src_tag = "WB" if "capture" in r else "LIVE"
                up_tag = " -> R2 OK & deleted" if do_upload else ""
                print(f"[{i:2d}/{len(LEADS)}] {src_tag:4s} {r['key']:26s} {len(data):>10d}B {pages:>4d}p {len(text):>7d}c{up_tag}", flush=True)
            finally:
                # Always delete local file immediately after processing/upload
                if path.exists():
                    path.unlink()
            if "capture" in r:
                time.sleep(1.5)
    finally:
        if STAGE.exists() and not any(STAGE.iterdir()):
            STAGE.rmdir()

    MANIFEST.write_text(json.dumps(out, indent=1) + "\n")
    kept = [l for l in TEXT.read_text().splitlines() if json.loads(l)["source"] != "duet-lead"]
    TEXT.write_text("\n".join(kept + [json.dumps(t, ensure_ascii=False) for t in texts]) + "\n")
    print(f"\nWrote {len(out)} records to {MANIFEST} and {len(texts)} text entries to {TEXT}.")


if __name__ == "__main__":
    main()
