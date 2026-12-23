#!/usr/bin/env python3
"""Derive the site database (build/site.db) and D1 SQL chunks from uap.db.

The source database is opened read-only. Only build/ is deleted and recreated.
"""
import csv
import hashlib
import json
import os
import re
import shutil
import sqlite3
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = str(ROOT.parent / "data" / "uap.db")
MIGRATION = ROOT / "src" / "db" / "migrations" / "0001_init.sql"
OVERRIDES = ROOT / "data" / "site" / "overrides.csv"
SUPPLEMENTAL = ROOT / "data" / "site" / "supplemental_records.json"
NARA_MEDIA = ROOT / "data" / "site" / "nara_media.json"
CIA_MEDIA = ROOT / "data" / "site" / "cia_media.json"
DIA_MEDIA = ROOT / "data" / "site" / "dia_media.json"
LAWS_MEDIA = ROOT / "data" / "site" / "laws_media.json"
FBI_MEDIA = ROOT / "data" / "site" / "fbi_media.json"
HEARINGS_MEDIA = ROOT / "data" / "site" / "hearings_media.json"
CREC_MEDIA = ROOT / "data" / "site" / "crec_media.json"
DIET_MEDIA = ROOT / "data" / "site" / "japan_diet_media.json"
UK_HANSARD_MEDIA = ROOT / "data" / "site" / "uk_hansard_media.json"
CA_HANSARD_MEDIA = ROOT / "data" / "site" / "ca_hansard_media.json"
CA_COMMITTEES_MEDIA = ROOT / "data" / "site" / "ca_committees_media.json"
PARLIAMENTS_MEDIA = ROOT / "data" / "site" / "parliaments_media.json"
NARA_UAP = ROOT / "data" / "site" / "nara_uap_records.json"
FOREIGN_GOV_MEDIA = ROOT / "data" / "site" / "foreign_gov_media.json"
REPORTS_MEDIA = ROOT / "data" / "site" / "reports_media.json"
DUET_LEADS_MEDIA = ROOT / "data" / "site" / "duet_leads_media.json"
NSA_MEDIA = ROOT / "data" / "site" / "nsa_media.json"
AARO_MEDIA = ROOT / "data" / "site" / "aaro_media.json"
AARO_VIDEOS = ROOT / "data" / "site" / "aaro_videos.json"
AARO_PRESS = ROOT / "data" / "site" / "aaro_press.json"
CASES = ROOT / "data" / "site" / "cases.json"
BREAKDOWNS = ROOT / "data" / "site" / "breakdowns.json"
BLUEBOOK = ROOT / "data" / "site" / "bluebook_records.json"
BLUEBOOK_MEDIA = ROOT / "data" / "site" / "bluebook_media.json"
BLUEBOOK_SOURCES = ROOT / "data" / "site" / "bluebook_sources.jsonl"
ARCHIVES_NZ_MEDIA = ROOT / "data" / "site" / "archives_nz_media.json"
ARCHIVES_NZ_SOURCES = ROOT / "data" / "site" / "archives_nz_sources.jsonl"
ARCHIVES_NZ_HELD = ROOT / "data" / "site" / "archives_nz_held.json"
NZDF_UFO_MEDIA = ROOT / "data" / "site" / "nzdf_ufo_media.json"
ROUND6_MEDIA = ROOT / "data" / "site" / "round6_media.json"
RECORD_LINKS = ROOT / "data" / "site" / "record_links.csv"
DATES = ROOT / "data" / "site" / "dates.csv"
ROUND5 = ROOT.parent / "data" / "research" / "intake-round5" / "candidates.jsonl"
OCR_TEXT = ROOT / "data" / "site" / "ocr_text.jsonl"
PREVIEWS = ROOT / "data" / "site" / "previews.json"
OCR_CHUNK = 8000
CHUNK_BYTES = 4_000_000

TITLE_ID = re.compile(r"^\s*([A-Z]{2,10}-UAP-[A-Z]{0,3}\d+[A-Za-z]?)")
ISO_DATE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
YEAR_ONLY = re.compile(r"^(\d{4})$")
MONTH_YEAR = re.compile(r"^([A-Za-z]+), (\d{4})$")
ANY_YEAR = re.compile(r"(\d{4})")
LOCAL_SAVE_NOTE = re.compile(r"\s*(Full text )?[Ss]aved\b[^.;]*?\bdata/raw/[^\s;]+?\.(pdf|html)[.;]?")
MONTHS = {m: i for i, m in enumerate(
    ["january", "february", "march", "april", "may", "june", "july",
     "august", "september", "october", "november", "december"], 1)}

# Insert order matters for readable FK failures; summaries is never written by prepare.
TABLE_ORDER = [
    "dvids", "records", "media", "record_media", "media_pages", "record_links", "documents", "record_documents",
    "people", "hearings", "hearing_appearances", "official_findings",
    "agency_reports", "aaro_documents", "claims", "claim_evidence",
    "claim_stats", "claim_records", "x_sources", "releases", "site_meta",
    "search_fts",
]


def norm(v):
    if isinstance(v, str):
        v = v.replace("\xa0", " ")
        if not v.strip():
            return None
    return v


def strip_api_key(url):
    if not url or "api_key" not in url:
        return url
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k != "api_key"]
    return urlunsplit(parts._replace(query=urlencode(query)))


def parse_incident(raw):
    if raw is None or raw.strip().lower() in ("n/a", "undated"):
        return None, None, "none"
    m = ISO_DATE.match(raw)
    if m:
        year = int(m.group(1))
        # The original ingest pivoted two-digit years into 20xx; nothing in PURSUE is future-dated.
        if year >= 2027:
            year -= 100
            return f"{year}{raw[4:]}", year, "pivot_fixed"
        return raw, year, "ok"
    m = YEAR_ONLY.match(raw)
    if m:
        return raw, int(raw), "partial"
    m = MONTH_YEAR.match(raw)
    if m and m.group(1).lower() in MONTHS:
        return f"{m.group(2)}-{MONTHS[m.group(1).lower()]:02d}", int(m.group(2)), "partial"
    m = ANY_YEAR.search(raw)
    return None, (int(m.group(1)) if m else None), "free_text"


def media_kind(mime, type_):
    mime = mime or ""
    if mime.startswith("video/"):
        return "audio_video" if type_ == "AUD" else "video"
    if mime.startswith("image/"):
        return "image"
    if mime == "application/pdf":
        return "pdf"
    raise ValueError(f"unknown mime {mime!r}")


def load_overrides():
    record_keys, media_links, incident_dates = {}, [], {}
    with open(OVERRIDES, newline="") as f:
        for row in csv.DictReader(f):
            if row["kind"] == "record_key":
                record_keys[int(row["key"])] = row["value"]
            elif row["kind"] == "media_link":
                media_links.append((row["key"], int(row["value"])))
            elif row["kind"] == "incident_date":
                incident_dates[int(row["key"])] = row["value"]
            else:
                raise ValueError(f"unknown override kind {row['kind']!r}")
    return record_keys, media_links, incident_dates


# Records from official releases outside the PURSUE tranches (uap.db stays read-only). Each one names its
# collection; release_tranche stays NULL so tranche ledgers and the scope are unchanged.
def load_supplemental():
    if not SUPPLEMENTAL.exists():
        return []
    items = json.loads(SUPPLEMENTAL.read_text())
    for s in items:
        if not s.get("collection"):
            raise SystemExit(f"supplemental record {s.get('slug')} has no collection")
        if s["media"].get("status", "hosted") == "hosted" and not s["media"].get("sha256"):
            raise SystemExit(f"supplemental record {s['slug']} has no sha256; check the downloaded file first")
        if s["media"].get("status") == "external" and not s["media"].get("official_url"):
            raise SystemExit(f"supplemental record {s['slug']} is external but has no official_url to embed")
    return items


NARA_FILE = {".pdf": ("pdf", "application/pdf"), ".mp4": ("video", "video/mp4"),
             ".mp3": ("audio_video", "audio/mpeg"), ".wav": ("audio_video", "audio/wav")}
SLASH_DATE = re.compile(r"(\d{1,2})[/-](\d{1,2})[/-](\d{4})\s*$")
MONTH_DAY_YEAR = re.compile(r"\b([A-Z][a-z]+)\.? (\d{1,2}), (\d{4})")
MONTH_YEAR_END = re.compile(r"\b([A-Z][a-z]+),? (\d{4})\s*$")
TITLE_YEAR = re.compile(r"\b(1[89]\d\d|20[0-2]\d)\b")
FAA_PLACE = re.compile(r"reported (?:in|near) the (.+?) area")


def valid_date(y, m, d):
    try:
        return datetime(int(y), int(m), int(d)).strftime("%Y-%m-%d")
    except ValueError:
        return None


# NARA leaves the item date empty, so the date comes from the title: for FAA reports it is the event date,
# for other items the document's own date, which is the closest the catalog gives.
def filename_title(title):
    """war.gov named some files after the National Archives record group and file id, and published that as the title."""
    if " " in title or "_" not in title and "-" not in title:
        return title
    rg = re.match(r"(\d+)_[^_]+_(.+)", title)
    if rg:
        return f"{rg[2].replace('_', ' ')} (Record Group {rg[1]})"
    head, _, rest = title.partition("_")
    return f"{head} {rest.replace('-', ' ').replace('_', ' ')}" if rest else title


def nara_title_date(title):
    if m := SLASH_DATE.search(title):
        if d := valid_date(m[3], m[1], m[2]):
            return d, "ok"
    if found := MONTH_DAY_YEAR.findall(title):
        mon, day, year = found[-1]
        if mon.lower() in MONTHS and (d := valid_date(year, MONTHS[mon.lower()], day)):
            return d, "ok"
    if (m := MONTH_YEAR_END.search(title)) and m[1].lower() in MONTHS:
        return f"{m[2]}-{MONTHS[m[1].lower()]:02d}", "partial"
    if found := TITLE_YEAR.findall(title):
        return found[-1], "partial"
    return None, "none"


def nara_agency(series):
    m = re.match(r"Records from (?:the )?(.+?) Relating to", series or "")
    name = m[1] if m else "National Archives"
    return {"Federal Bureau of Investigation": "FBI"}.get(name, name)


# NARA RG 615, the UAP Records Collection. Items come from nara_items; each hosted file must be listed
# in nara_media.json with the hash of the copy uploaded to R2, or as "missing" when only NARA's copy is linked.
def build_nara(src, template):
    if not NARA_MEDIA.exists():
        return [], [], [], []
    hosted = {f["file"]: f for f in json.loads(NARA_MEDIA.read_text())}
    text = {d["filename"]: d["text_excerpt"] for d in rows(src, "SELECT filename, text_excerpt FROM nara_documents")
            if len((d["text_excerpt"] or "").strip()) >= 50 and not d["text_excerpt"].startswith("[extract_error")}
    records, media, record_media, search = [], [], [], []
    items = rows(src, "SELECT * FROM nara_items WHERE level = 'item' ORDER BY naid")
    for i, it in enumerate(items):
        rec = json.loads(it["raw_json"])["record"]
        objs = json.loads(it["objects_json"])
        missing = [o["filename"] for o in objs if f"{it['naid']}_{o['filename']}" not in hosted]
        if missing:
            raise SystemExit(f"NARA item {it['naid']} has files not in nara_media.json: {missing}")
        exts = {Path(o["filename"]).suffix.lower() for o in objs}
        rid, key = 200000 + i, it["uap_id"] or f"NAID-{it['naid']}"
        date, status = nara_title_date(it["title"])
        places = [s["heading"] for s in rec.get("subjects") or [] if s.get("authorityType") == "geographicPlaceName"]
        if not places and (m := FAA_PLACE.search(it["scope"] or "")):
            places = [m[1]]
        posted = sorted(o["objectCreatedDate"][:10] for o in rec.get("digitalObjects") or [] if o.get("objectCreatedDate"))
        records.append({
            **{k: None for k in template},
            "id": rid,
            "slug": "nara-" + re.sub(r"[^a-z0-9]+", "-", key.lower()).strip("-"),
            "record_key": key,
            "record_id_raw": it["uap_id"],
            "title": it["title"],
            "type": "VID" if ".mp4" in exts else "AUD" if exts & {".mp3", ".wav"} else "PDF",
            "agency": nara_agency(it["series_title"]),
            "release_tranche": None,
            "release_date": posted[0] if posted else None,
            "incident_date_published": None,
            "incident_date": date,
            "incident_year": int(date[:4]) if date else None,
            "incident_date_status": status,
            "location": "; ".join(places) or None,
            "redacted": 0,
            "featured": 0,
            "description": it["scope"] or None,
            "official_url": f"https://catalog.archives.gov/id/{it['naid']}",
            "collection": "nara-rg615",
        })
        for j, o in enumerate(objs):
            f = hosted[f"{it['naid']}_{o['filename']}"]
            kind, mime = NARA_FILE[Path(o["filename"]).suffix.lower()]
            mid = 200000 + len(media)
            media.append({
                "id": mid, "media_key": key, "filename": o["filename"], "tranche": None, "kind": kind, "mime": mime,
                "bytes": f.get("bytes"), "sha256": f.get("sha256"), "path": f.get("path"), "github_release_url": None,
                "official_url": o["url"], "status": f.get("status", "hosted"),
                "source_kind": "nara-catalog" if f.get("status", "hosted") == "hosted" else "missing",
                "notes": f.get("notes"),
                "duration_s": f.get("duration_s"),
            })
            record_media.append({"record_id": rid, "media_id": mid, "role": "primary" if j == 0 else "variant"})
            if t := text.get(f"{it['naid']}_{o['filename']}"):
                search.append({"kind": "document", "ref": records[-1]["slug"], "title": o["filename"], "body": t})
    return records, media, record_media, search


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def span_date(start, end):
    if not start:
        return None, "none"
    if start == end or not end:
        return start, "ok"
    if start[:7] == end[:7]:
        return start[:7], "partial"
    return start[:4], "partial"


# Round-5 catalogue rows. CIA files are hosted (Internet Archive copies matched to the CIA's listed size,
# checksum and pages; see cia_media.json). UK and Canadian files stay with those governments: the records
# carry the catalogue description and link, and no media rows.
def build_foreign(template):
    if not ROUND5.exists():
        return [], [], []
    rows5 = [json.loads(l) for l in ROUND5.read_text().splitlines() if l.strip()]
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []

    hosted = {f["doc"]: f for f in json.loads(CIA_MEDIA.read_text())} if CIA_MEDIA.exists() else {}
    for i, r in enumerate(x for x in rows5 if x["proposed_collection"] == "cia-ufo"):
        doc = re.search(r"DOC_(\d+)\.pdf", r["file_url"])[1]
        f = hosted.get(doc)
        if not f:
            raise SystemExit(f"CIA document {doc} is not in cia_media.json")
        rid = 300000 + i
        desc = f"CIA FOIA reading room document {doc}, {f['pages']} pages, from the collection 'UFOs: Fact or Fiction?'."
        if dup := re.search(r"maybe records (\S+)", r.get("possible_duplicate_of") or ""):
            desc += f" Possibly the same document as record {dup[1]}, from a different file."
        records.append({**base, "id": rid, "slug": f"cia-{doc}", "record_key": f"CIA-{doc}", "title": r["title"],
                        "type": "PDF", "agency": "CIA", "incident_date_status": "none", "description": desc,
                        "official_url": r["url"], "collection": "cia-ufo"})
        mid = 300000 + len(media)
        media.append({"id": mid, "media_key": f"CIA-{doc}", "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": r["file_url"], "status": "hosted",
                      "source_kind": "cia-wayback", "notes": f.get("notes"), "duration_s": None})
        record_media.append({"record_id": rid, "media_id": mid, "role": "primary"})

    dia = {f["file_id"]: f for f in json.loads(DIA_MEDIA.read_text())} if DIA_MEDIA.exists() else {}
    for i, r in enumerate(x for x in rows5 if x["proposed_collection"] == "dia-aawsap"):
        fid = re.search(r"FileId (\d+)", r["catalog_ref"])[1]
        f = dia.get(fid)
        if not f:
            raise SystemExit(f"DIA file {fid} is not in dia_media.json")
        rid = 330000 + i
        desc = f"DIA FOIA reading room file {fid}, {f['pages']} pages, released with the DIA's records on the Advanced Aerospace Weapon System Applications Program (AAWSAP)."
        if r.get("possible_duplicate_of"):
            desc += f" The same document is also in the war.gov releases as record {r['possible_duplicate_of']}, from a different file."
        # DIA gives month-level dates, stored as the first of the month.
        date = r["date"][:7] if r["date"] and r["date"].endswith("-01") else r["date"]
        records.append({**base, "id": rid, "slug": f"dia-{fid}", "record_key": f"DIA-{fid}", "title": r["title"],
                        "type": "PDF", "agency": "DIA", "incident_date": date,
                        "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": "none" if not date else "partial" if len(date) < 10 else "ok",
                        "description": desc, "official_url": r["url"], "collection": "dia-aawsap"})
        mid = 330000 + i
        media.append({"id": mid, "media_key": f"DIA-{fid}", "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": r["file_url"], "status": "hosted",
                      "source_kind": "dia-wayback", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": mid, "role": "primary"})

    laws = {f["catalog_ref"]: f for f in json.loads(LAWS_MEDIA.read_text())} if LAWS_MEDIA.exists() else {}
    notes = {
        "BILLS-118s2226es, Title XC": " This is the Senate-passed text and was not enacted as written; its enacted remnant is sections 1841-1843 of P.L. 118-31.",
        "PL 117-263 sec. 6802": " It restates section 1683 of the FY2022 NDAA in full, the section that establishes AARO.",
    }
    # P.L. 117-263's "sec. 1683" is the text its sec. 6802 inserts, so that record carries both.
    for i, r in enumerate(x for x in rows5 if x["proposed_collection"] == "us-law" and x["catalog_ref"] in laws):
        f = laws[r["catalog_ref"]]
        rid = 340000 + i
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": r["catalog_ref"], "title": r["title"],
                        "type": "LAW", "agency": "Congress", "release_date": r["date"], "incident_date": r["date"],
                        "incident_year": int(r["date"][:4]) if r["date"] else None,
                        "incident_date_status": "ok" if r["date"] else "none",
                        "description": f"{r['title']}. The section's text, from the official copy on govinfo.gov (U.S. Government Publishing Office).{notes.get(r['catalog_ref'], '')}",
                        "official_url": r["url"], "collection": "us-law"})
        media.append({"id": rid, "media_key": f["slug"], "filename": f["file"], "tranche": None, "kind": "text",
                      "mime": "text/plain", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": r["url"], "status": "hosted",
                      "source_kind": "govinfo", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})

    for f in json.loads(FBI_MEDIA.read_text()) if FBI_MEDIA.exists() else []:
        rid = 350000 + f["part"]
        records.append({**base, "id": rid, "slug": f"fbi-ufo-part-{f['part']:02d}", "record_key": f"FBI-UFO-{f['part']:02d}",
                        "title": f"FBI file: UFO, part {f['part']} of 16", "type": "PDF", "agency": "FBI",
                        "incident_date_status": "none",
                        "description": f"Part {f['part']} of 16 of the FBI's UFO file as posted in the FBI Vault, {f['pages']} pages.",
                        "official_url": f["page_url"], "collection": "fbi-vault"})
        media.append({"id": rid, "media_key": f"FBI-UFO-{f['part']:02d}", "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["file_url"], "status": "hosted",
                      "source_kind": "fbi-wayback", "notes": f.get("notes"), "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})

    for i, r in enumerate(x for x in rows5 if x["proposed_collection"] == "uk-mod"):
        date, status = span_date(r["date"], r.get("date_end"))
        opened = re.match(r"(\d{2})/(\d{2})/(\d{4})", r.get("opening_date") or "")
        # Closed files carry their scheduled opening date, which has not happened yet.
        closed = r["closure_status"] == "D" or (opened and int(opened[3]) > datetime.now().year)
        access = (f"Closed: The National Archives lists this file as not open to the public until {opened[3]}."
                  if closed and opened else "Closed: The National Archives lists this file as not yet open." if closed
                  else "Digitised by The National Archives." if r["digitised"]
                  else "Not digitised; the paper file is at The National Archives, Kew.")
        if closed:
            opened = None
        title = r["title"] if len(r["title"]) <= 160 else r["title"][:r["title"].rfind(" ", 0, 157)] + "…"
        agency = None if re.match(r"^[A-Z]{2,4}/", r["agency"]) else r["agency"]
        records.append({**base, "id": 310000 + i, "slug": "uk-" + slugify(r["catalog_ref"]),
                        "record_key": r["catalog_ref"], "title": title, "type": "FILE", "agency": agency,
                        "release_date": valid_date(opened[3], opened[2], opened[1]) if opened else None,
                        "incident_date": date, "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": status,
                        "description": f"{r['title'].rstrip('.')}. Covering dates: {r['covering_dates']}. {access}",
                        "official_url": r["url"], "collection": "uk-mod"})

    for i, r in enumerate(x for x in rows5 if x["proposed_collection"] == "ca-lac" and x["kind"] == "document"):
        n = re.search(r"-(\d+)-e\.html", r["url"])[1]
        date, status = nara_title_date(r["case"])
        place = re.sub(r",\s*(?:[A-Z][a-z]+ (?:\d{1,2}, )?)?\d{4}$", "", r["case"])
        records.append({**base, "id": 320000 + i, "slug": f"ca-lac-{n}", "record_key": f"LAC-{n}", "title": r["title"],
                        "type": "FILE", "agency": r["agency"], "incident_date": date,
                        "incident_year": int(date[:4]) if date else None, "incident_date_status": status,
                        "location": place,
                        "description": f"{r['title']}. LAC reference: {r['catalog_ref']}. Shown in Library and Archives "
                                       f"Canada's exhibit 'Canada's UFOs: The Search for the Unknown' (2005, since retired) "
                                       f"as {r['pages']} page image(s); the archival file itself is larger.",
                        "official_url": r["archive_url"], "collection": "ca-lac"})
    return records, media, record_media


# Project Blue Book (NARA RG 341). Records in bluebook_media.json carry our PDF of NARA's scans
# (scripts/bluebook_scans.py); the rest link to the catalog until they are copied.
# Case-file titles are "Place, Month Year"; the admin and FTD series are dated by their own titles.
BLUEBOOK_SERIES = {597821: "case file", 595175: "administrative file", 542184: "Foreign Technology Division file"}


def build_bluebook(template):
    if not BLUEBOOK.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    hosted = {f["naid"]: f for f in json.loads(BLUEBOOK_MEDIA.read_text())} if BLUEBOOK_MEDIA.exists() else {}
    records, media, record_media = [], [], []
    for i, r in enumerate(json.loads(BLUEBOOK.read_text())):
        case = r["series"] == 597821
        # "Place, Month Year - Incident Number: N"; transcribers mark gaps as [BLANK] or [ILLEGIBLE].
        head, _, when = re.split(r"\s+-\s+Incident Number:", r["title"])[0].rpartition(",")
        date, status = nara_title_date(when or r["title"])
        if date and int(date[:4]) < 1940:  # e.g. "October 1922": a catalog typo; Blue Book's files start in the 1940s
            date, status = None, "none"
        place = head.strip() if case and re.sub(r"\[(?:BLANK|ILLEGIBLE)\]|[,\s]", "", head) else None
        f = hosted.get(r["naid"])
        bad = f and f.get("unreadable_pages")
        scans = (f"{f['pages']} pages, copied here from the National Archives' scans as a grayscale PDF"
                 + (f"; page {', '.join(map(str, bad))} is missing or damaged in the National Archives' copy and is "
                    f"shown as a placeholder" if bad else "") if f
                 else f"{r['pages']} page scans at the National Archives" if r["pages"]
                 else "not yet digitized by the National Archives")
        roll = f" Microfilm T1206; {r['roll_note'][0].lower()}{r['roll_note'][1:]}" if r.get("roll_note") else ""
        records.append({**base, "id": 400000 + i, "slug": f"bluebook-{r['naid']}", "record_key": f"NAID {r['naid']}",
                        "title": r["title"], "type": "FILE", "agency": "U.S. Air Force",
                        "incident_date": date if case else None,
                        "incident_year": int(date[:4]) if case and date else None,
                        "incident_date_status": status if case else "none", "location": place,
                        "description": f"Project Blue Book {BLUEBOOK_SERIES[r['series']]}: {r['title']}. {scans}.{roll}",
                        "official_url": f"https://catalog.archives.gov/id/{r['naid']}", "collection": "usaf-bluebook"})
        if f:
            media.append({"id": 400000 + i, "media_key": f"NAID-{r['naid']}", "filename": f["file"], "tranche": None,
                          "kind": "pdf", "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"],
                          "path": f["path"], "github_release_url": None,
                          "official_url": f"https://catalog.archives.gov/id/{r['naid']}", "status": "hosted",
                          "source_kind": "nara-bluebook", "notes": None, "duration_s": None})
            record_media.append({"record_id": 400000 + i, "media_id": 400000 + i, "role": "primary"})
    return records, media, record_media


# One record per hearing transcript (scripts/hearing_transcripts.py), slug transcript-<hearing_id>.
def build_hearing_transcripts(template, hearings):
    if not HEARINGS_MEDIA.exists():
        return [], [], []
    by_id = {h["hearing_id"]: h for h in hearings}
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(HEARINGS_MEDIA.read_text())):
        h = by_id[f["hearing_id"]]
        rid = 360000 + i
        source = ("the official printed hearing from the U.S. Government Publishing Office"
                  if f["source_kind"] == "govinfo-hearing"
                  else f"the committee's posted transcript ({f['publisher']}); GPO has not printed this hearing")
        records.append({**base, "id": rid, "slug": f"transcript-{f['hearing_id']}",
                        "record_key": f.get("package") or f"transcript {h['hearing_date']}",
                        "title": f"Hearing transcript: {h['title']}", "type": "PDF", "agency": "Congress",
                        "release_date": h["hearing_date"], "incident_date": h["hearing_date"],
                        "incident_year": int(h["hearing_date"][:4]), "incident_date_status": "ok",
                        "description": f"Transcript of the {h['hearing_date']} hearing of the {h['body']}, "
                                       f"{f['pages']} pages. This copy is {source}.",
                        "official_url": f["page_url"] or f["file_url"], "collection": "congress-hearings"})
        media.append({"id": rid, "media_key": f"transcript-{f['hearing_id']}", "filename": f["file"], "tranche": None,
                      "kind": "pdf", "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"],
                      "path": f["path"], "github_release_url": None, "official_url": f["file_url"], "status": "hosted",
                      "source_kind": f["source_kind"], "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# Congressional Record items on UAP (scripts/congress_record.py): floor statements, amendments and conferees'
# explanatory statements. Long items keep only their UAP passages and say so.
CREC_NAMED = re.compile(r"^(Text of Senate Amendment \d+|.*(AUTHORIZATION ACT|EXPLANATORY|DISCLOSURE|S\. Res\.).*)$", re.I)


def build_congress_record(template):
    if not CREC_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(CREC_MEDIA.read_text())):
        rid = 398000 + i
        named = f["heading"] or (f["granule_title"] if CREC_NAMED.match(f["granule_title"]) else None)
        if named and named.isupper():
            named = named.title().replace(" For ", " for ").replace(" Of ", " of ").replace(" The ", " the ").replace(" On ", " on ")
        place = f"Congressional Record, {f['chamber']}, {f['date']}, p. {f['page']}"
        title = f"{named} ({place})" if named else f"{f['chamber']} proceedings: passages on UAP ({place})"
        what = ("Only the passages that discuss UAP are kept here; […] marks text left out. The full item is on govinfo.gov."
                if f["excerpt"] else "The full text of this item.")
        again = "".join(f" Printed again on {a['date']} ({a['granule'].split('-Pg')[1]})." for a in f["also_printed"])
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f["granule"], "title": title,
                        "type": "CREC", "agency": "Congress", "release_date": f["date"], "incident_date": f["date"],
                        "incident_year": int(f["date"][:4]), "incident_date_status": "ok",
                        "description": f"{f['granule_title']}, from the Congressional Record of {f['date']} ({f['chamber']}). {what}{again}",
                        "official_url": f["url"], "collection": "congress-record"})
        media.append({"id": rid, "media_key": f["slug"], "filename": f["file"], "tranche": None, "kind": "text",
                      "mime": "text/plain", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["html_url"], "status": "hosted",
                      "source_kind": "govinfo-crec-excerpt" if f["excerpt"] else "govinfo-crec", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# Japan's National Diet: meetings where UFOs or UAP were raised (scripts/japan_diet.py), in the original Japanese.
def build_japan_diet(template):
    if not DIET_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(DIET_MEDIA.read_text())):
        rid = 399000 + i
        people = ", ".join(f["speakers"])
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f"{f['house']} {f['meeting']} {f['issue']}",
                        "title": f"Japan's Diet on UFOs and UAP: {f['house_en']}, {f['meeting_en']}, {f['date']}",
                        "type": "DIET", "agency": "National Diet of Japan", "release_date": f["date"],
                        "incident_date": f["date"], "incident_year": int(f["date"][:4]), "incident_date_status": "ok",
                        "description": f"The passages on UFOs and UAP from the official minutes of the {f['house_en']} "
                                       f"{f['meeting_en']} ({f['house']} {f['meeting']} {f['issue']}), in the original Japanese. "
                                       f"Speakers: {people}. No official English translation exists.",
                        "official_url": f["meeting_url"], "collection": "japan-diet"})
        media.append({"id": rid, "media_key": f["slug"], "filename": f["file"], "tranche": None, "kind": "text",
                      "mime": "text/plain", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["meeting_url"], "status": "hosted",
                      "source_kind": "ndl-kokkai", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# The UK Parliament's debates, written answers and written questions on UFOs (scripts/uk_hansard.py).
def build_uk_hansard(template):
    if not UK_HANSARD_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(UK_HANSARD_MEDIA.read_text())):
        rid = 520000 + i
        house = f"House of {f['house']}"
        if f["kind"] == "written question":
            desc = (f"Written question {f['uin']} in the {house}"
                    + (f", answered for the {f['answering_body']} on {f['answered']}." if f["answered"] else ", not yet answered."))
        else:
            desc = (f"{'The passages on UFOs from a' if f['excerpt'] else 'The full text of a'} "
                    f"{'debate' if f['kind'] == 'debate' else 'written answer'} in the {house}, from Hansard"
                    f"{'; […] marks speeches left out' if f['excerpt'] else ''}.")
        if f["speakers"]:
            desc += f" Speakers: {', '.join(f['speakers'][:8])}{' and others' if len(f['speakers']) > 8 else ''}."
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f.get("uin") or f["ext_id"],
                        "title": f"UK Parliament on UFOs: {f['title']} ({house}, {f['kind']}, {f['date']})",
                        "type": "HANSARD", "agency": "UK Parliament", "release_date": f["date"],
                        "incident_date": f["date"], "incident_year": int(f["date"][:4]), "incident_date_status": "ok",
                        "description": desc, "official_url": f["url"], "collection": "uk-hansard"})
        media.append({"id": rid, "media_key": f["slug"], "filename": f["file"], "tranche": None, "kind": "text",
                      "mime": "text/plain", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["url"], "status": "hosted",
                      "source_kind": "uk-hansard-excerpt" if f["excerpt"] else "uk-hansard", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# Canada's House of Commons: written questions on UAP from the official Hansard (scripts/ca_hansard.py).
def build_ca_hansard(template):
    if not CA_HANSARD_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(CA_HANSARD_MEDIA.read_text())):
        rid = 521000 + i
        desc = (f"Written question {f['uin']} in Canada's House of Commons ({f['parliament']} Parliament, sitting "
                f"{f['sitting']}), from the official Hansard"
                + (f", with the government's answer." if f["answered"] else
                   "; made an order for return, so the answer was tabled as a sessional paper and is not in Hansard."))
        desc += f" Speakers: {', '.join(f['speakers'])}."
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f["uin"],
                        "title": f"Canada's House of Commons on UAP: {f['title']} ({f['date']})",
                        "type": "HANSARD", "agency": "House of Commons of Canada", "release_date": f["date"],
                        "incident_date": f["date"], "incident_year": int(f["date"][:4]), "incident_date_status": "ok",
                        "description": desc, "official_url": f["url"], "collection": "ca-hansard"})
        media.append({"id": rid, "media_key": f["slug"], "filename": f["file"], "tranche": None, "kind": "text",
                      "mime": "text/plain", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["url"], "status": "hosted",
                      "source_kind": "ca-hansard", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# Canada's House of Commons committee evidence on the February 2023 high-altitude objects (scripts/ca_committees.py).
def build_ca_committees(template):
    if not CA_COMMITTEES_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(CA_COMMITTEES_MEDIA.read_text())):
        rid = 525000 + i
        desc = (f"{'The passages on the subject from' if f['excerpt'] else 'The full text of'} the evidence of the House of "
                f"Commons {f['committee_name']} ({f['committee']}, {f['parliament']} Parliament, meeting {f['meeting']})"
                f"{'; […] marks what is left out' if f['excerpt'] else ''}.")
        if f["speakers"]:
            desc += f" Speakers: {', '.join(f['speakers'][:8])}{' and others' if len(f['speakers']) > 8 else ''}."
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f["uin"],
                        "title": f"Canada's House of Commons, {f['committee_name']}: {f['title']} ({f['date']})",
                        "type": "HANSARD", "agency": "House of Commons of Canada", "release_date": f["date"],
                        "incident_date": f["date"], "incident_year": int(f["date"][:4]), "incident_date_status": "ok",
                        "description": desc, "official_url": f["url"], "collection": "ca-committees"})
        media.append({"id": rid, "media_key": f["slug"], "filename": f["file"], "tranche": None, "kind": "text",
                      "mime": "text/plain", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["url"], "status": "hosted",
                      "source_kind": "ca-committee-excerpt" if f["excerpt"] else "ca-committee", "notes": None,
                      "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# The rest of the National Archives' UAP bulk-download list (scripts/nara_uap_crawl.py): Air Force UFO case
# files and investigations outside Blue Book, the Roswell report source files, films, photographs and
# presidential library files. Catalogue only; the scans stay at NARA.
NARA_UAP_TYPE = {"Textual Records": "FILE", "Photographs and other Graphic Materials": "IMG", "Moving Images": "VID",
                 "Sound Recordings": "AUD", "Artifacts": "FILE"}


def build_nara_uap(template):
    if not NARA_UAP.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records = []
    for i, r in enumerate(json.loads(NARA_UAP.read_text())):
        date, status = nara_title_date(r["title"])
        if r["date"] and status == "none":
            date, status = r["date"], "ok" if len(r["date"]) == 10 else "partial"
        if date and not 1940 <= int(date[:4]) <= 2030:
            date, status = None, "none"
        library = r["group"] if r["group"] and "Library" in r["group"] else None
        # Library and file-unit titles like "9507055" or "[UFO] [1]" only make sense with their series.
        cryptic = library or not TERM_UFO.search(r["title"]) and len(r["title"]) < 40
        title = f"{library or 'National Archives'}: {r['series']}, {r['title']}" if cryptic and r["series"] else r["title"]
        held = f"Held by the {library}" if library else f"Held by the National Archives ({r['group']})" if r["group"] else "Held by the National Archives"
        scans = (f"{r['objects']} digitized {'file' if r['objects'] == 1 else 'files'} on the National Archives catalog, not copied here"
                 if r["objects"] else "not digitized by the National Archives")
        parts = [f"{r['title'].rstrip('.')}.", f"Series: {r['series']}." if r["series"] else "",
                 f"{r['record_group']}." if r["record_group"] and not library else "", f"{held}; {scans}.",
                 f"FOIA case {r['foia']}." if r["foia"] else "",
                 f"NARA marks access as {r['access'].lower()}." if r["access"] and r["access"] != "Unrestricted" else ""]
        if r["scope"]:
            scope = re.sub(r"\s+", " ", r["scope"]).strip()
            parts.append(scope if len(scope) <= 600 else scope[:scope.rfind(" ", 0, 597)] + "…")
        records.append({**base, "id": 600000 + i, "slug": f"nara-uap-{r['naid']}", "record_key": f"NAID {r['naid']}",
                        "title": title if len(title) <= 200 else title[:title.rfind(" ", 0, 197)] + "…",
                        "type": NARA_UAP_TYPE.get((r["types"] or ["Textual Records"])[0], "FILE"),
                        "agency": library or "National Archives", "incident_date": date,
                        "incident_year": int(date[:4]) if date else None, "incident_date_status": status,
                        "location": place[1] if (place := re.match(r"^\d{4}: (.+?), [A-Z][a-z]+ \d", r["title"])) else None,
                        "description": " ".join(p for p in parts if p),
                        "official_url": f"https://catalog.archives.gov/id/{r['naid']}", "collection": "nara-uap"})
    return records, [], []


TERM_UFO = re.compile(r"unidentified|\bUFOs?\b|\bUAPs?\b|saucer|blue ?book|roswell|sighting", re.I)


# European Parliament questions with their answers, Bundestag papers and Oireachtas written answers
# (scripts/parliaments.py). An EP question's answer is a second file on the same record.
PARLIAMENT_IDS = {"eu-parliament": 522000, "germany-bundestag": 523000, "ireland-oireachtas": 524000}
PARLIAMENT_SOURCE = {"eu-parliament": "europarl", "germany-bundestag": "bundestag-dip", "ireland-oireachtas": "oireachtas"}


def build_parliaments(template):
    if not PARLIAMENTS_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media, seen = [], [], [], {}
    for f in json.loads(PARLIAMENTS_MEDIA.read_text()):
        c = f["collection"]
        rid = PARLIAMENT_IDS[c] + seen.setdefault(c, 0)
        seen[c] += 1
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f["key"], "title": f["title"],
                        "type": "HANSARD" if c == "ireland-oireachtas" else "PDF", "agency": f["agency"],
                        "release_date": f["date"], "incident_date": f["date"], "incident_year": int(f["date"][:4]),
                        "incident_date_status": "ok", "description": f["description"],
                        "official_url": f["page_url"], "collection": c})
        for n, x in enumerate(f["files"]):
            mid = rid + 500 * n
            media.append({"id": mid, "media_key": x["file"].rsplit(".", 1)[0], "filename": x["file"], "tranche": None,
                          "kind": x["kind"], "mime": x["mime"].split(";")[0], "bytes": x["bytes"], "sha256": x["sha256"],
                          "path": x["path"], "github_release_url": None, "official_url": x["official_url"],
                          "status": "hosted", "source_kind": PARLIAMENT_SOURCE[c], "notes": None, "duration_s": None})
            record_media.append({"record_id": rid, "media_id": mid, "role": x["role"]})
    return records, media, record_media


# Government UFO/UAP files from Chile, Argentina, Italy, Denmark and Spain, and the NRC's drone records
# (scripts/foreign_gov.py). Each collection has its own id block so adding to one leaves the others' ids alone.
FOREIGN_GOV_IDS = {"chile-sefaa": 500000, "argentina-ciae": 510000, "nrc-uas": 511000, "italy-am": 512000,
                   "denmark-flyvevaabnet": 513000, "spain-ea": 514000}


def build_foreign_gov(template):
    if not FOREIGN_GOV_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media, seen = [], [], [], {}
    for f in json.loads(FOREIGN_GOV_MEDIA.read_text()):
        c = f["collection"]
        rid = FOREIGN_GOV_IDS[c] + seen.setdefault(c, 0)
        seen[c] += 1
        date = f["date"]
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f["key"], "title": f["title"],
                        "type": "PDF", "agency": f["agency"], "release_date": f["release_date"],
                        "incident_date": date, "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": "none" if not date else "ok" if len(date) == 10 else "partial",
                        "location": f["location"], "description": f"{f['description']} {f['pages']} page{'s' if f['pages'] != 1 else ''}.",
                        "official_url": f["page_url"], "collection": c})
        media.append({"id": rid, "media_key": f["key"], "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["file_url"], "status": "hosted",
                      "source_kind": f["source_kind"], "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# The New Zealand Defence Force's 2010 redacted release of its UFO files, from the Internet Archive item NewZealandUFO
# (nzdf_ufo_media.json, scripts/nzdf_ufo.py). Ids 515000 upward. The description is kept as written: it records provenance and Crown copyright.
NZDF_UFO_ID = 515000


def build_nzdf_ufo(template):
    if not NZDF_UFO_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 1, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(NZDF_UFO_MEDIA.read_text())):
        rid, date = NZDF_UFO_ID + i, f["date"]
        if f["collection"] != "nzdf-ufo" or f["path"] != f"nzdf-ufo/{f['file']}":
            raise SystemExit(f"{f['file']}: unexpected collection or media path")
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f["key"], "title": f["title"],
                        "type": "PDF", "agency": f["agency"], "release_date": f["release_date"],
                        "incident_date": date, "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": "none" if not date else "ok" if len(date) == 10 else "partial",
                        "location": f["location"], "description": f["description"],
                        "official_url": f["page_url"], "collection": "nzdf-ufo"})
        media.append({"id": rid, "media_key": f["key"], "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["file_url"], "status": "hosted",
                      "source_kind": f["source_kind"], "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# Round 6 intake (scripts/intake_round6.py): SEFAA cases, OSD/JS FOIA and NSA files, members' UAP letters and
# releases, and other governments' UAP documents. Ids 530000 upward, in round6_media.json order, so adding to the
# end leaves earlier ids alone. Each entry names its own collection.
ROUND6_ID = 530000


def build_round6(template):
    if not ROUND6_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(ROUND6_MEDIA.read_text())):
        rid, date, pages = ROUND6_ID + i, f["date"], f["pages"]
        text = f["kind"] == "text"
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f["key"], "title": f["title"],
                        "type": "PAGE" if text else "PDF", "agency": f["agency"], "release_date": f["release_date"],
                        "redacted": f["redacted"], "incident_date": date, "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": "none" if not date else "ok" if len(date) == 10 else "partial",
                        "location": f.get("location"),
                        "description": f["description"] + ("" if text else f" {pages} page{'s' if pages != 1 else ''}."),
                        "official_url": f["page_url"], "collection": f["collection"]})
        media.append({"id": rid, "media_key": f["key"], "filename": f["file"], "tranche": None,
                      "kind": f["kind"], "mime": "text/plain" if text else "application/pdf", "bytes": f["bytes"],
                      "sha256": f["sha256"], "path": f["path"], "github_release_url": None, "official_url": f["file_url"],
                      "status": "hosted", "source_kind": f["source_kind"], "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# The DoD IG's UAP evaluation summary and the Condon report (scripts/official_reports.py).
def build_official_reports(template):
    if not REPORTS_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(REPORTS_MEDIA.read_text())):
        rid = 370000 + i
        records.append({**base, "id": rid, "slug": f"report-{f['key'].lower()}", "record_key": f["key"],
                        "title": f["title"], "type": "PDF", "agency": f["agency"], "release_date": f["date"],
                        "incident_date": f["date"], "incident_year": int(f["date"][:4]), "incident_date_status": "ok",
                        "description": f"{f['description']} {f['pages']} pages.",
                        "official_url": f["page_url"], "collection": "official-reports"})
        media.append({"id": rid, "media_key": f["key"], "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["file_url"], "status": "hosted",
                      "source_kind": f["source_kind"], "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# Duet research pass lead files: FAA, NASA, OSD/JS FOIA, DOE FOIA, 1966 hearing, etc. (scripts/ingest_duet_leads.py).
def build_duet_leads(template):
    if not DUET_LEADS_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(DUET_LEADS_MEDIA.read_text())):
        rid = 375000 + i
        date = f.get("date")
        rel_date = f.get("release_date") or date
        pages = f["pages"]
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f["key"], "title": f["title"],
                        "type": "PDF", "agency": f["agency"], "release_date": rel_date,
                        "incident_date": date, "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": "none" if not date else "ok" if len(date) == 10 else "partial",
                        "description": f"{f['description']} {pages} page{'s' if pages != 1 else ''}.",
                        "official_url": f["page_url"], "collection": f["collection"]})
        media.append({"id": rid, "media_key": f["key"], "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["file_url"], "status": "hosted",
                      "source_kind": f["source_kind"], "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# NSA UFO files that the National Archives' RG 457 copy lacks (scripts/nsa_ufo.py).
def build_nsa_ufo(template):
    if not NSA_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 1, "featured": 0}
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(NSA_MEDIA.read_text())):
        rid, key = 380000 + i, f["file"].removesuffix(".pdf")
        date = "1980-09-30" if key.startswith("in_camera") else None
        records.append({**base, "id": rid, "slug": f"nsa-{key.replace('_', '-')}", "record_key": key,
                        "title": f["title"], "type": "PDF", "agency": "National Security Agency",
                        "incident_date": date, "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": "ok" if date else "none",
                        "description": f"From the NSA's declassified UFO collection on nsa.gov; not in the National "
                                       f"Archives' copy of the collection. Released with redactions. {f['pages']} pages.",
                        "official_url": f["page_url"], "collection": "nsa-ufo"})
        media.append({"id": rid, "media_key": key, "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["file_url"], "status": "hosted",
                      "source_kind": "nsa-wayback", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# Archives New Zealand UFO files, saved by Hermes in a browser session (scripts/archives_nz.py).
ARCHIVES_NZ_AGENCY = {
    "R17729163": "New Zealand Ministry of Foreign Affairs (Permanent Mission to the United Nations, New York)",
    "R1634567": "New Zealand Department of Scientific and Industrial Research (DSIR)",
    "R2258259": "New Zealand Meteorological Service",
}
ARCHIVES_NZ_CREDIT = ("Archives New Zealand Te Rua Mahara o te Kāwanatanga, reference {item}. Published by Archives NZ "
                      "under a Creative Commons Attribution 2.0 licence (CC BY 2.0); letters or clippings from others "
                      "in the file may carry their own copyright.")


def build_archives_nz(template):
    if not ARCHIVES_NZ_MEDIA.exists():
        return [], [], []
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    repeats = {}
    for line in ARCHIVES_NZ_SOURCES.read_text().splitlines():
        d, first = json.loads(line), {}
        for n, (_, _, sha) in enumerate(d["pages"], 1):
            if sha in first:
                repeats.setdefault(d["item"], []).append(f" Pages {first[sha]} and {n} are the same scan; Archives NZ serves it twice.")
            first.setdefault(sha, n)
    records, media, record_media = [], [], []
    for i, f in enumerate(json.loads(ARCHIVES_NZ_MEDIA.read_text())):
        rid, item = 390000 + i, f["item"]
        start, _, end = f["dates"].partition(" - ")
        year = int(start) if start == end else None
        years = start if start == end else f"{start}–{end}"
        records.append({**base, "id": rid, "slug": f"archives-nz-{item.lower()}", "record_key": item,
                        "title": f"{f['title']} [{years}]", "type": "PDF", "agency": ARCHIVES_NZ_AGENCY[item],
                        "incident_date": str(year) if year else None, "incident_year": year,
                        "incident_date_status": "partial" if year else "none",
                        "description": f"A New Zealand government file, {years}, scanned by Archives New Zealand: "
                                       f"{f['pages']} page scans, joined here into one PDF without re-compression."
                                       + "".join(repeats.get(item, [])) + " " + ARCHIVES_NZ_CREDIT.format(item=item),
                        "official_url": f["page_url"], "collection": "archives-nz"})
        media.append({"id": rid, "media_key": item, "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["page_url"], "status": "hosted",
                      "source_kind": "archives-nz", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    access = {(True, "restricted"): "Archives NZ has digitised it, but access is restricted, so it can't be viewed online.",
              (False, "restricted"): "It has not been digitised, and access is restricted.",
              (False, "open"): "It is open to the public but has not been digitised; the paper file can be seen in an "
                               "Archives NZ reading room."}
    for i, f in enumerate(json.loads(ARCHIVES_NZ_HELD.read_text()) if ARCHIVES_NZ_HELD.exists() else []):
        start, _, end = f["dates"].partition(" - ")
        years = start if start == end else f"{start}–{end}"
        records.append({**base, "id": 390100 + i, "slug": f"archives-nz-{f['item'].lower()}", "record_key": f["item"],
                        "title": f"{f['title']} [{years}]", "type": "FILE", "agency": f["agency"],
                        "incident_date": start if start == end else None, "incident_year": int(start) if start == end else None,
                        "incident_date_status": "partial" if start == end else "none",
                        "description": f"A New Zealand government file, {years}, held at Archives New Zealand Te Rua Mahara "
                                       f"o te Kāwanatanga (reference {f['item']}). {access[(f['digitised'], f['access'])]}",
                        "official_url": f["page_url"], "collection": "archives-nz"})
    return records, media, record_media


# AARO's published PDFs (scripts/aaro_files.py, from Internet Archive captures) and its DVIDS videos
# (scripts/aaro_videos.py). Videos over wrangler's 300 MiB upload limit are listed but not yet copied.
AARO_SECTIONS = {
    "UAP-Case-Resolution-Reports": "case resolution reports", "Official-UAP-Imagery": "official UAP imagery",
    "Congressional-Press-Products": "congressional and press products", "Resources": "resources",
    "FAQ": "FAQ", "About-AARO": "about AARO", "Submit-A-Report": "reporting", "UAP-Records": "UAP records",
    "EFOIA-Reading-Room": "FOIA reading room",
}
AARO = "All-domain Anomaly Resolution Office (AARO)"


def aaro_slug(name):
    return "aaro-" + re.sub(r"[^a-z0-9]+", "-", re.sub(r"^aaros?[_-]+", "", name.lower())).strip("-")


def build_aaro(template):
    base = {**{k: None for k in template}, "release_tranche": None, "redacted": 0, "featured": 0}
    records, media, record_media = [], [], []
    section = lambda url: AARO_SECTIONS[url.rstrip("/").rsplit("/", 1)[-1]]
    for i, f in enumerate(json.loads(AARO_MEDIA.read_text()) if AARO_MEDIA.exists() else []):
        rid, stem = 395000 + i, f["file"].rsplit(".", 1)[0]
        foia = re.fullmatch(r"FOIA release (.+)", f["title"])
        date = None if foia else f.get("date")
        title = f"AARO FOIA release {foia.group(1)}" if foia else f["title"]
        desc = (f"Records AARO released under the Freedom of Information Act (request {foia.group(1)}), as posted in its "
                f"FOIA reading room." if foia else f"Published by AARO on aaro.mil ({section(f['listed_on'])})." if f["listed_on"]
                else "Published by AARO on aaro.mil.")
        records.append({**base, "id": rid, "slug": aaro_slug(stem), "record_key": stem, "title": title, "type": "PDF",
                        "agency": "Deputy Secretary of Defense" if title.startswith("Establishment") else AARO,
                        "incident_date": date, "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": "none" if not date else "partial" if len(date) < 10 else "ok",
                        "description": f"{desc} {f['pages']} pages.", "official_url": f["listed_on"] or f["original"], "collection": "aaro"})
        media.append({"id": rid, "media_key": stem, "filename": f["file"], "tranche": None, "kind": "pdf",
                      "mime": "application/pdf", "bytes": f["bytes"], "sha256": f["sha256"], "path": f["path"],
                      "github_release_url": None, "official_url": f["original"], "status": "hosted",
                      "source_kind": "aaro-wayback", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    for i, v in enumerate(json.loads(AARO_VIDEOS.read_text()) if AARO_VIDEOS.exists() else []):
        rid, hosted = 396000 + i, bool(v.get("sha256"))
        # DVIDS fills unknown parts of "date taken" with 01, and repeats the posting date when it has none.
        taken = v.get("date_taken") if v.get("date_taken") != v.get("date_posted") else None
        date = taken and (taken[:4] if taken[5:] == "01-01" else taken[:7] if taken[8:] == "01" else taken)
        records.append({**base, "id": rid, "slug": f"aaro-video-{v['dvids_id']}", "record_key": f"DVIDS {v['dvids_id']}",
                        "title": v["title"], "type": "VID", "agency": AARO,
                        "release_date": v.get("date_posted"),
                        "incident_date": date, "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": "none" if not date else "ok" if len(date) == 10 else "partial",
                        "description": f"{v['description']} Published by AARO on DVIDS and listed on aaro.mil "
                                       f"({section(v['listed_on'])}).",
                        "official_url": v["page_url"], "thumbnail_url": v["thumbnail"], "image_alt": v["title"],
                        "collection": "aaro"})
        media.append({"id": rid, "media_key": f"DVIDS-{v['dvids_id']}", "filename": f"{v['dvids_id']}.mp4", "tranche": None,
                      "kind": "video", "mime": "video/mp4", "bytes": v["bytes"], "sha256": v.get("sha256"),
                      "path": v.get("path"), "github_release_url": None, "official_url": v["mp4_url"],
                      "status": "hosted" if hosted else "missing", "source_kind": "dvids" if hosted else "missing",
                      "notes": None if hosted else "larger than the 300 MiB upload limit; not copied yet", "duration_s": v.get("duration_s")})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    for i, f in enumerate(json.loads(AARO_PRESS.read_text()) if AARO_PRESS.exists() else []):
        rid, pdf = 397000 + i, f["kind"] == "pdf"
        what = ("transcript" if "(transcript)" in f["title"] else "news story" if "(news story)" in f["title"]
                else "biography" if pdf else "press release")
        title = re.sub(r"\s*\((transcript|news story)\)$", "", f["title"])
        site = "war.gov" if "war.gov" in f["url"] else "aaro.mil" if pdf else "defense.gov"
        desc = (f"Defense Department {what}, listed by AARO on aaro.mil ({section(f['listed_on'])}). "
                + ("The PDF as AARO posted it." if pdf else f"The headline and article text from {site}, without the page around it."))
        date = f["date"]
        records.append({**base, "id": rid, "slug": f["slug"], "record_key": f["slug"].upper(), "title": title,
                        "type": "PDF" if pdf else "PAGE",
                        "agency": AARO if pdf else "Department of War" if site == "war.gov" else "Department of Defense",
                        "release_date": date, "incident_date": date, "incident_year": int(date[:4]) if date else None,
                        "incident_date_status": "none" if not date else "ok" if len(date) == 10 else "partial",
                        "description": desc, "official_url": f["url"], "collection": "aaro"})
        media.append({"id": rid, "media_key": f["slug"], "filename": f["file"], "tranche": None, "kind": "pdf" if pdf else "text",
                      "mime": "application/pdf" if pdf else "text/plain", "bytes": f["bytes"], "sha256": f["sha256"],
                      "path": f["path"], "github_release_url": None, "official_url": f["url"], "status": "hosted",
                      "source_kind": "aaro-wayback", "notes": None, "duration_s": None})
        record_media.append({"record_id": rid, "media_id": rid, "role": "primary"})
    return records, media, record_media


# A finding whose source document is hosted here links to that record. Matched on the official file URL;
# two need naming: the HRR is held as the National Archives' copy, and the Starlink row cites aaro.mil's home page.
# The National Archives' copies of these reports carry its own catalogue description naming the same report.
FINDING_RECORDS = {"aaro-hr2-vol1-2024": "nara-330uap000005-released",
                   "aaro-starlink-flaring": "aaro-satellite-flaring-paper-508-final-04222025",
                   "odni-prelim-2021-06-25": "nara-576uap0003",
                   "odni-annual-2022": "nara-naid-493495782",
                   "odni-fy2023-annual": "nara-330uap000001-released",
                   "odni-fy2024-annual": "nara-330uap000007-released",
                   "aaro-fy2025-annual": "aaro-fy2025-consolidated-annual-report-on-uap"}

# Documents cited by claims under an address other than the one the held copy came from.
SOURCE_RECORDS = {"hhrg-118-go06-transcript-20241113.pdf": "transcript-house-oversight-2024-11-13"}


def link_findings(findings, records, media, record_media):
    slug_by_id = {r["id"]: r["slug"] for r in records}
    media_by_id = {m["id"]: m for m in media}
    by_url = {}
    for l in sorted(record_media, key=lambda l: l["role"] != "primary"):
        m = media_by_id[l["media_id"]]
        if m["official_url"] and m["status"] == "hosted":
            by_url.setdefault(m["official_url"].lower(), slug_by_id[l["record_id"]])
    slugs = set(slug_by_id.values())
    for f in findings:
        slug = FINDING_RECORDS.get(f["finding_id"]) or by_url.get((f["source_url"] or "").lower())
        if slug and slug not in slugs:
            raise SystemExit(f"finding {f['finding_id']} names a record that does not exist: {slug}")
        f["record_slug"] = slug


# dates.csv dates records that have no published incident date: "stated" when the title or description gives
# the incident date, "document" when the record is about no single incident and is dated by when it was
# written, "estimated" for Blue Book case files dated by the files filed either side of them.
def apply_dates(records):
    by_slug = {r["slug"]: r for r in records}
    for d in csv.DictReader(DATES.open()) if DATES.exists() else []:
        r = by_slug.get(d["slug"])
        if r is None or r["incident_year"] is not None:
            raise SystemExit(f"dates.csv: {d['slug']} does not exist or already has a date")
        r.update(incident_date=d["date"], incident_year=int(d["date"][:4]), incident_date_status=d["status"])


XREF_RE = re.compile(
    r"\b([A-Z]{2,8}-UAP-[A-Z0-9]+|DODIG-\d{4}-\d+|AD\d{7}|FIA-\d{2}-\d{4}|CHRG-[A-Za-z0-9]+|DEFE\s+\d+/\d+|AIR\s+\d+/\d+|\d{2}-F-\d{4})\b",
    re.I,
)


# record_links.csv is hand-checked; the Blue Book administrative series also lists 52 files twice, once
# without scans, so each unscanned listing points at the scanned one with the same title.
# We also extract exact cross-document ID references from OCR text and record descriptions.
def build_record_links(records, media, record_media):
    slugs = {r["slug"] for r in records}
    out = {}
    for l in csv.DictReader(RECORD_LINKS.open()) if RECORD_LINKS.exists() else []:
        if l["from_slug"] not in slugs or l["to_slug"] not in slugs:
            raise SystemExit(f"record_links.csv names a record that does not exist: {l}")
        out[(l["from_slug"], l["to_slug"])] = (l["relation"], l.get("assessment") or None)
        out.setdefault((l["to_slug"], l["from_slug"]), (l["relation"], None))
    hosted = {x["record_id"] for x in record_media}
    admin = defaultdict(list)
    for r in records:
        if r["collection"] == "usaf-bluebook" and r["description"].startswith("Project Blue Book administrative file"):
            admin[r["title"]].append(r)
    for title, group in admin.items():
        scanned = [r for r in group if r["id"] in hosted]
        for r in group:
            if r["id"] not in hosted and len(scanned) == 1:
                s = scanned[0]["slug"]
                out[(r["slug"], s)] = ("the same administrative file, listed twice by the National Archives; that listing has the page scans", None)
                out[(s, r["slug"])] = ("the same administrative file's other National Archives listing, without scans", None)

    key_to_slug = {}
    for r in records:
        rk = r.get("record_key")
        if not rk:
            continue
        for m in XREF_RE.finditer(rk):
            key_to_slug.setdefault(re.sub(r"\s+", " ", m.group(1).upper()), r["slug"])

    def add_xref(src_slug, tgt_slug, key):
        if tgt_slug and tgt_slug != src_slug:
            out.setdefault((src_slug, tgt_slug), (f"references {key}", None))
            out.setdefault((tgt_slug, src_slug), (f"referenced by this record ({key})", None))

    for r in records:
        blob = f"{r.get('title') or ''} {r.get('description') or ''}"
        for m in XREF_RE.finditer(blob):
            k = re.sub(r"\s+", " ", m.group(1).upper())
            add_xref(r["slug"], key_to_slug.get(k), k)

    if OCR_TEXT.exists():
        slug_by_id = {r["id"]: r["slug"] for r in records}
        rec_by_media = {}
        for l in sorted(record_media, key=lambda x: x["role"] != "primary"):
            rec_by_media.setdefault(l["media_id"], slug_by_id[l["record_id"]])
        sha_to_slug = {}
        for m in media:
            if m["sha256"] and m["id"] in rec_by_media:
                sha_to_slug.setdefault(m["sha256"], rec_by_media[m["id"]])
        for line in OCR_TEXT.read_text().splitlines():
            d = json.loads(line)
            src = sha_to_slug.get(d["sha256"])
            if not src:
                continue
            for m in XREF_RE.finditer(d["text"]):
                k = re.sub(r"\s+", " ", m.group(1).upper())
                add_xref(src, key_to_slug.get(k), k)

    return [{"from_slug": a, "to_slug": b, "relation": rel, "assessment": why} for (a, b), (rel, why) in sorted(out.items())]


# breakdowns.json is hand-written: the site's own physics breakdowns of videos, kept apart from official
# findings. Each one names its case, records, claims and (optionally) the official finding it is compared with.
BREAKDOWN_VERDICTS = {"fits_mundane", "does_not_fit", "not_enough_data"}


def build_breakdowns(records, claims, findings):
    rec = {r["slug"] for r in records}
    clm = {c["claim_id"] for c in claims}
    fnd = {f["finding_id"] for f in findings}
    cases = {c["id"] for c in json.loads(CASES.read_text())} if CASES.exists() else set()
    out = []
    for b in json.loads(BREAKDOWNS.read_text()) if BREAKDOWNS.exists() else []:
        missing = ([x for x in b["records"] if x not in rec] + [x for x in b["claims"] if x not in clm]
                   + ([b["case"]] if b["case"] not in cases else [])
                   + ([b["official"]["finding"]] if b["official"].get("finding") and b["official"]["finding"] not in fnd else []))
        if missing:
            raise SystemExit(f"breakdown {b['id']} names what does not exist: {missing}")
        if b["verdict"] not in BREAKDOWN_VERDICTS:
            raise SystemExit(f"breakdown {b['id']} has unknown verdict {b['verdict']}")
        for r in b["results"]:
            lo, hi = r["axis"]
            if not (lo <= r["low"] <= r["high"] <= hi) or (r["value"] is not None and not r["low"] <= r["value"] <= r["high"]):
                raise SystemExit(f"breakdown {b['id']} result {r['label']} is outside its band or axis")
        out.append(b)
    return out


# cases.json is hand-written: each case names its records, findings and hearings. Everything else on a case
# page (AARO's conclusion, the claims, the timeline) is derived from those links, so it stays in step.
def build_cases(records, record_links, claim_records, claims, people, findings, hearings):
    rec = {r["slug"]: r for r in records}
    fnd = {f["finding_id"]: f for f in findings}
    hrg = {h["hearing_id"]: h for h in hearings}
    clm = {c["claim_id"]: c for c in claims}
    names = {p["person_id"]: p["name"] for p in people}
    out = []
    for case in json.loads(CASES.read_text()) if CASES.exists() else []:
        missing = ([x for x in case["records"] if x not in rec] + [x for x in case["findings"] if x not in fnd]
                   + [x for x in case["hearings"] if x not in hrg])
        if missing:
            raise SystemExit(f"case {case['id']} names what does not exist: {missing}")
        slugs = set(case["records"])
        analyses, seen = [], set()
        for l in record_links:
            if l["from_slug"] in slugs and l["assessment"] and l["to_slug"] not in seen:
                seen.add(l["to_slug"])
                analyses.append({"slug": l["to_slug"], "title": rec[l["to_slug"]]["title"], "relation": l["relation"],
                                 "assessment": l["assessment"]})
        claim_ids = sorted({cr["claim_id"] for cr in claim_records if cr["record_slug"] in slugs},
                           key=lambda c: (clm[c]["claim_date"] or "9999", c))
        events = [{"date": case["date"], "kind": "incident", "text": case["title"], "href": None}] if case["date"] else []
        for slug in case["records"]:
            r = rec[slug]
            if r["release_date"] and r["type"] == "VID":
                events.append({"date": r["release_date"], "kind": "video", "text": r["title"], "href": f"/records/{slug}"})
        events += [{"date": fnd[f]["document_date"], "kind": "finding", "text": fnd[f]["title"], "href": f"/findings/{f}"}
                   for f in case["findings"] if fnd[f]["document_date"]]
        events += [{"date": hrg[h]["hearing_date"], "kind": "hearing", "text": f"{hrg[h]['body'] or 'hearing'}: {hrg[h]['title'] or ''}",
                    "href": f"/hearings/{h}"} for h in case["hearings"]]
        for c in claim_ids:
            q = clm[c]["quote_text"]
            events.append({"date": clm[c]["claim_date"], "kind": "claim", "href": f"/claims/{c}",
                           "text": f"{names.get(clm[c]['person_id'], clm[c]['person_id'])}: {q[:140]}{'…' if len(q) > 140 else ''}"})
        events.sort(key=lambda e: (e["date"] or "9999", e["kind"] != "incident"))
        out.append({**case, "analyses": analyses, "claim_ids": claim_ids, "events": events})
    return out


NARA_HOST = "https://catalog.archives.gov/"


# Each Blue Book PDF page's official NARA image (url, bytes, sha256), from scripts/bluebook_scans.py.
def build_media_pages(media):
    out = []
    if BLUEBOOK_SOURCES.exists():
        mid = {m["media_key"]: m["id"] for m in media if m["source_kind"] == "nara-bluebook"}
        for line in BLUEBOOK_SOURCES.read_text().splitlines():
            d = json.loads(line)
            for n, (url, size, sha, *note) in enumerate(d["pages"], 1):
                out.append({"media_id": mid[f"NAID-{d['naid']}"], "page": n, "url": url.removeprefix(NARA_HOST),
                            "bytes": size, "sha256": sha, "note": note[0] if note else None})
    if ARCHIVES_NZ_SOURCES.exists():
        mid = {m["media_key"]: m["id"] for m in media if m["source_kind"] == "archives-nz"}
        for line in ARCHIVES_NZ_SOURCES.read_text().splitlines():
            d = json.loads(line)
            for n, (fl, size, sha) in enumerate(d["pages"], 1):
                out.append({"media_id": mid[d["item"]], "page": n, "url": fl, "bytes": size, "sha256": sha, "note": None})
    return out


def rows(src, sql):
    cur = src.execute(sql)
    cols = [d[0] for d in cur.description]
    return [{c: norm(v) for c, v in zip(cols, r)} for r in cur]


def insert(dst, table, items):
    if not items:
        return
    cols = list(items[0].keys())
    dst.executemany(
        f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})",
        [tuple(i[c] for c in cols) for i in items],
    )


def sql_literal(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def build_dvids(src):
    out = []
    for r in rows(src, "SELECT id, title, description, date, date_published, duration, url, "
                       "mp4_url, mp4_bytes, thumbnail, keywords FROM dvids_assets ORDER BY id"):
        for k in ("url", "mp4_url", "thumbnail"):
            r[k] = strip_api_key(r[k])
        out.append(r)
    return out


def build_records_and_media(src, dvids_ids):
    record_key_over, media_link_over, incident_over = load_overrides()
    media_src = rows(src, "SELECT * FROM media_assets ORDER BY id")
    by_key, by_url = defaultdict(list), defaultdict(list)
    for m in media_src:
        by_key[m["record_id"]].append(m)
        if m["official_url"]:
            by_url[m["official_url"]].append(m)

    media = []
    for m in media_src:
        hosted = bool(m["r2_url"])
        media.append({
            "id": m["id"],
            "media_key": m["record_id"],
            "filename": m["filename"],
            "tranche": m["tranche"],
            "kind": media_kind(m["mime"], m["type"]),
            "mime": m["mime"],
            "bytes": m["bytes"],
            "sha256": m["sha256"],
            "path": urlsplit(m["r2_url"]).path.lstrip("/") if hosted else None,
            "github_release_url": m["github_release_url"],
            "official_url": m["official_url"],
            "source_kind": m["source_kind"],
            "status": "hosted" if hosted else "missing",
            "notes": m["notes"],
            "duration_s": None,
        })

    records, record_media, via = [], [], Counter()
    incident_fixes = 0
    for r in rows(src, "SELECT * FROM records ORDER BY id"):
        raw_key = r["record_id"]
        key = record_key_over.get(r["id"], raw_key)
        m = TITLE_ID.match(r["title"])
        title_key = m.group(1).upper() if m else None
        matched = []
        if key and key in by_key:
            matched, how = by_key[key], "record_id"
        elif title_key and title_key in by_key:
            matched, how, key = by_key[title_key], "title", title_key
        elif r["document_url"] in by_url:
            matched, how = by_url[r["document_url"]], "official_url"
            key = key or matched[0]["record_id"]
        else:
            how, key = "none", key or title_key
        via[how] += 1
        for mm in matched:
            record_media.append({"record_id": r["id"], "media_id": mm["id"], "role": "primary"})

        date, year, status = parse_incident(r["incident_date"])
        if r["id"] in incident_over:
            date, year, status = incident_over[r["id"]], int(incident_over[r["id"]][:4]), "corrected"
        if status == "pivot_fixed":
            incident_fixes += 1
        dvids_id = f"video:{r['dvids_video_id']}" if r["dvids_video_id"] else None
        records.append({
            "id": r["id"],
            "slug": key.lower() if key else f"r{r['id']}",
            "record_key": key,
            "record_id_raw": raw_key,
            "title": r["title"],
            "type": r["type"],
            "agency": r["agency"],
            "release_tranche": r["release_tranche"],
            "release_date": r["release_date"],
            "incident_date_published": r["incident_date"],
            "incident_date": date,
            "incident_year": year,
            "incident_date_status": status,
            "location": r["incident_location"],
            "redacted": r["redacted"] or 0,
            "featured": r["featured"] or 0,
            "description": r["description"],
            "official_url": r["document_url"],
            "thumbnail_url": r["thumbnail_url"],
            "image_alt": r["image_alt"],
            "virin": r["virin"],
            "dvids_id": dvids_id if dvids_id in dvids_ids else None,
            "video_title": r["video_title"],
            "pdf_pairing": r["pdf_pairing"],
            "video_pairing": r["video_pairing"],
            "collection": None,
        })

    linked = {(x["record_id"], x["media_id"]) for x in record_media}
    for media_key, record_pk in media_link_over:
        for mm in by_key[media_key]:
            if (record_pk, mm["id"]) not in linked:
                record_media.append({"record_id": record_pk, "media_id": mm["id"], "role": "variant"})
                via["override"] += 1

    for s in load_supplemental():
        m = s.pop("media")
        records.append({
            **{k: None for k in records[0]},
            **s,
            "record_id_raw": None,
            "release_tranche": None,
            "redacted": 0,
            "featured": 0,
            "incident_date_published": s["incident_date"],
            "incident_date_status": "none" if not s["incident_date"] else "partial" if len(s["incident_date"]) < 10 else "ok",
        })
        # Defaults describe the 2020 Navy videos; other items state their own kind, source and hosting.
        kind = m.get("kind", "video")
        media.append({
            "id": m["id"], "media_key": s["record_key"], "filename": m["filename"], "tranche": None,
            "kind": kind, "mime": m.get("mime", {"video": "video/mp4", "pdf": "application/pdf"}.get(kind)),
            "bytes": m["bytes"], "sha256": m["sha256"], "path": m["path"],
            "github_release_url": None, "official_url": m["official_url"], "source_kind": m.get("source_kind", "navair-foia"),
            "status": m.get("status", "hosted"), "notes": None, "duration_s": m["duration_s"],
        })
        record_media.append({"record_id": s["id"], "media_id": m["id"], "role": "primary"})
        via["supplemental"] += 1

    nara_records, nara_media, nara_links, nara_search = build_nara(src, records[0])
    records += nara_records
    media += nara_media
    record_media += nara_links
    via["nara"] = len(nara_media)

    f_records, f_media, f_links = build_foreign(records[0])
    records += f_records
    media += f_media
    record_media += f_links
    via["cia"] = len(f_media)
    b_records, b_media, b_links = build_bluebook(records[0])
    records += b_records
    media += b_media
    record_media += b_links
    via["bluebook"] = len(b_media)

    # war.gov refuses its thumbnails when embedded on another site, so previews are made from our own copy.
    previews = json.loads(PREVIEWS.read_text()) if PREVIEWS.exists() else {}
    sha_of = {m["id"]: m["sha256"] for m in media}
    primary = {x["record_id"]: sha_of[x["media_id"]] for x in record_media if x["role"] == "primary"}
    for r in records:
        if (r["thumbnail_url"] or "").startswith("https://www.war.gov/"):
            p = previews.get(primary.get(r["id"]))
            r["thumbnail_url"] = p["path"] if p else None

    slugs = Counter(r["slug"] for r in records)
    dupes = [s for s, n in slugs.items() if n > 1]
    if dupes:
        raise SystemExit(f"duplicate slugs: {dupes}")
    return records, media, record_media, dict(via), incident_fixes, nara_search


def build_documents(src):
    docs = []
    for d in rows(src, "SELECT id, filename, release_bundle, bytes, sha256, pdf_pages, text_excerpt "
                       "FROM documents ORDER BY id"):
        d["has_text"] = 1 if len((d["text_excerpt"] or "").strip()) >= 50 else 0
        docs.append(d)
    links = rows(src, "SELECT record_pk, document_id FROM record_documents ORDER BY record_pk, document_id")
    return docs, links


def doc_leaf(u):
    leaf = unquote(urlsplit((u or "").strip()).path.rstrip("/").rsplit("/", 1)[-1]).lower()
    return leaf if re.search(r"\.(pdf|txt|mp4)$", leaf) else None


def url_key(u):
    return re.sub(r"^https?://(www\.)?", "", (u or "").strip()).rstrip("/").lower()


def build_claim_derived(claims, evidence, records, media, record_media, findings):
    counts = defaultdict(Counter)
    for e in evidence:
        counts[e["claim_id"]][e["relationship"]] += 1
    stats = []
    for c in claims:
        n = counts[c["claim_id"]]
        weighty = n["supports"] + n["contradicts"] + n["official_finding"]
        total = sum(n.values())
        stats.append({
            "claim_id": c["claim_id"],
            "n_supports": n["supports"],
            "n_contradicts": n["contradicts"],
            "n_official": n["official_finding"],
            "n_contextual": n["contextual"],
            "n_total": total,
            "evidence_state": "none" if total == 0 else ("contextual_only" if weighty == 0 else "has_evidence"),
            "status_basis_gap": 1 if c["verification_status"] in ("corroborated", "contradicted") and weighty == 0 else 0,
        })
    slug_by_key = {r["record_key"].upper(): r["slug"] for r in records if r["record_key"]}
    claim_records, unresolved = [], []
    for c in claims:
        for key in (c["related_record_ids"] or "").split(","):
            key = key.strip()
            if not key:
                continue
            slug = slug_by_key.get(key.upper())
            if slug:
                claim_records.append({"claim_id": c["claim_id"], "record_slug": slug})
            else:
                unresolved.append((c["claim_id"], key))
    if unresolved:
        raise SystemExit(f"unresolved related_record_ids: {unresolved}")
    # A claim also cites every record whose official copy is one of its sources. URLs shared by more
    # than two records are index pages (e.g. aaro.mil/Resources), not a document, so they link nothing.
    slug_by_id = {r["id"]: r["slug"] for r in records}
    media_url = {m["id"]: m["official_url"] for m in media}
    by_url = defaultdict(set)
    for r in records:
        if r["official_url"]:
            by_url[url_key(r["official_url"])].add(r["slug"])
    for rm in record_media:
        if media_url.get(rm["media_id"]):
            by_url[url_key(media_url[rm["media_id"]])].add(slug_by_id[rm["record_id"]])
    # A report cited at any of its official addresses (dni.gov, odni.gov, archive.dni.gov, aaro.mil) is the
    # finding's held copy; matched on the file name, so only links to a document count, never an index page.
    by_leaf = dict(SOURCE_RECORDS)
    for f in findings:
        if f["record_slug"] and doc_leaf(f["source_url"]):
            by_leaf.setdefault(doc_leaf(f["source_url"]), f["record_slug"])
    cited = [(c["claim_id"], c["primary_source_url"]) for c in claims] + [(e["claim_id"], e["source_url"]) for e in evidence]
    for cid, u in cited:
        slugs = by_url.get(url_key(u), ()) or ({by_leaf[doc_leaf(u)]} if doc_leaf(u) in by_leaf else ())
        if u and len(slugs) <= 2:
            claim_records += [{"claim_id": cid, "record_slug": sl} for sl in sorted(slugs)]
    seen, unique = set(), []
    for cr in claim_records:
        if (cr["claim_id"], cr["record_slug"]) not in seen:
            seen.add((cr["claim_id"], cr["record_slug"]))
            unique.append(cr)
    return stats, unique


def build_releases(records, media):
    by_tranche = defaultdict(list)
    for r in records:
        if r["release_tranche"] is not None:
            by_tranche[r["release_tranche"]].append(r)
    out = []
    for t in sorted(by_tranche):
        rs = by_tranche[t]
        ms = [m for m in media if m["tranche"] == t]
        out.append({
            "tranche": t,
            "release_date": max(r["release_date"] for r in rs if r["release_date"]),
            "record_count": len(rs),
            "type_counts": json.dumps(dict(Counter(r["type"] for r in rs).most_common()), sort_keys=False),
            "agency_counts": json.dumps(dict(Counter(r["agency"] for r in rs).most_common()), sort_keys=False),
            "hosted_media_bytes": sum(m["bytes"] or 0 for m in ms if m["status"] == "hosted"),
            "hosted_media_count": sum(1 for m in ms if m["status"] == "hosted"),
            "missing_media_count": sum(1 for m in ms if m["status"] == "missing"),
        })
    return out


def build_search(records, docs, doc_links, claims, findings, people, hearings):
    out = []

    def add(kind, ref, title, *body):
        out.append({"kind": kind, "ref": ref, "title": title or "",
                    "body": "\n".join(b for b in body if b)})

    slug_by_pk = {r["id"]: r["slug"] for r in records}
    for r in records:
        add("record", r["slug"], r["title"], r["record_key"], r["description"], r["location"])
    first_record = {}
    for l in doc_links:
        first_record.setdefault(l["document_id"], slug_by_pk[l["record_pk"]])
    for d in docs:
        if d["id"] in first_record and d["has_text"]:
            add("document", first_record[d["id"]], d["filename"], d["text_excerpt"])
    names = {p["person_id"]: p["name"] for p in people}
    for c in claims:
        add("claim", c["claim_id"], f"{names.get(c['person_id'], c['person_id'])} · {c['claim_date'] or 'undated'}",
            c["quote_text"], c["verification_notes"])
    for f in findings:
        add("finding", f["finding_id"], f["title"], f["summary"], f["notes"])
    for p in people:
        add("person", p["person_id"], p["name"], p["aliases"], p["roles"], p["affiliation"], p["notes"])
    for h in hearings:
        add("hearing", h["hearing_id"], h["title"], h["body"], h["notes"])
    return out


OCR_WORD = re.compile(r"^[(\"'‘“]?((?=[A-Za-z]*[AEIOUYaeiouy])[A-Za-z]{3,}|\d{1,4})[)\"'’”.,;:!?-]*$")


# Specks and stamps come out as runs of symbols; keep only lines where most tokens read as words or numbers.
def ocr_clean(page):
    kept = []
    for line in page.splitlines():
        toks = line.split()
        words = [t for t in toks if OCR_WORD.match(t)]
        if sum(1 for t in words if not t.strip("()\"'‘’“”.,;:!?-").isdigit()) >= 2 and len(words) / len(toks) >= 0.5:
            kept.append(" ".join(toks))
    return " ".join(kept)


# Tesseract text for image-only scans, keyed by file hash. Each file's pages are grouped into chunks of
# about OCR_CHUNK characters so every page is searchable without oversized statements.
def build_ocr_search(records, media, record_media):
    if not OCR_TEXT.exists():
        return []
    slug_by_pk = {r["id"]: r["slug"] for r in records}
    record_by_media = {}
    for l in sorted(record_media, key=lambda l: l["role"] != "primary"):
        record_by_media.setdefault(l["media_id"], slug_by_pk[l["record_id"]])
    slug_by_sha = {}
    for m in media:
        if m["sha256"] and m["id"] in record_by_media:
            slug_by_sha.setdefault(m["sha256"], record_by_media[m["id"]])
    out = []
    for line in OCR_TEXT.read_text().splitlines():
        d = json.loads(line)
        ref = slug_by_sha.get(d["sha256"])
        if not ref:
            raise SystemExit(f"OCR text for {d['name']} matches no hosted file")
        pages = [ocr_clean(p) for p in d["text"].rstrip("\f").split("\f")]
        start, buf = 1, []
        for i, p in enumerate(pages, 1):
            buf.append(p)
            if sum(len(b) for b in buf) >= OCR_CHUNK or i == len(pages):
                body = "\n".join(b for b in buf if b)
                if len(body) >= 50:
                    unit = "part" if d["engine"].startswith(("statute", "congressional", "ndl", "hansard")) else "page"
                    span = f"{unit} {start}" if start == i else f"{unit}s {start}–{i}"
                    out.append({"kind": "document", "ref": ref, "title": f"{d['name']} · {span} · {'machine-read (OCR)' if d['engine'].startswith('tesseract') or 'OCR' in d['engine'] else 'statute text' if d['engine'].startswith('statute') else 'Congressional Record text' if d['engine'].startswith('congressional') else 'Diet minutes (Japanese)' if d['engine'].startswith('ndl') else 'Hansard text' if d['engine'].startswith('hansard') else 'text of the web page' if d['engine'] == 'web page' else 'text from the PDF'}",
                                "body": body[:OCR_CHUNK * 2]})
                start, buf = i + 1, []
    return out


def write_sql_chunks(dst, sql_dir):
    sql_dir.mkdir(parents=True)
    files, max_stmt = [], 0
    n = 0
    for table in TABLE_ORDER:
        cur = dst.execute(f"SELECT * FROM {table}")
        cols = [d[0] for d in cur.description]
        head = f"INSERT INTO {table} ({', '.join(cols)}) VALUES "
        buf, size, part = [], 0, 0

        def flush():
            nonlocal buf, size, part, n
            if not buf:
                return
            n += 1
            path = sql_dir / f"{n:03d}_{table}{'_' + str(part) if part else ''}.sql"
            path.write_text("".join(buf))
            files.append(path.name)
            buf, size = [], 0
            part += 1

        for row in cur:
            stmt = head + "(" + ", ".join(sql_literal(v) for v in row) + ");\n"
            max_stmt = max(max_stmt, len(stmt.encode()))
            if size + len(stmt) > CHUNK_BYTES:
                flush()
            buf.append(stmt)
            size += len(stmt)
        flush()
    return files, max_stmt


def main():
    src_path = os.environ.get("UAP_DB", DEFAULT_SRC)
    build = Path(os.environ.get("SITE_BUILD", ROOT / "build"))
    if build.exists():
        shutil.rmtree(build)
    build.mkdir(parents=True)

    src = sqlite3.connect(f"file:{src_path}?mode=ro", uri=True)
    dst = sqlite3.connect(build / "site.db")
    dst.executescript(MIGRATION.read_text())

    dvids = build_dvids(src)
    records, media, record_media, via, incident_fixes, nara_search = build_records_and_media(src, {d["id"] for d in dvids})
    docs, doc_links = build_documents(src)
    people = rows(src, "SELECT * FROM people ORDER BY person_id")
    hearings = rows(src, "SELECT * FROM hearings ORDER BY hearing_date")
    h_records, h_media, h_links = build_hearing_transcripts(records[0], hearings)
    o_records, o_media, o_links = build_official_reports(records[0])
    dl_records, dl_media, dl_links = build_duet_leads(records[0])
    n_records, n_media, n_links = build_nsa_ufo(records[0])
    z_records, z_media, z_links = build_archives_nz(records[0])
    a_records, a_media, a_links = build_aaro(records[0])
    c_records, c_media, c_links = build_congress_record(records[0])
    j_records, j_media, j_links = build_japan_diet(records[0])
    g_records, g_media, g_links = build_foreign_gov(records[0])
    nz_records, nz_media, nz_links = build_nzdf_ufo(records[0])
    r6_records, r6_media, r6_links = build_round6(records[0])
    u_records, u_media, u_links = build_uk_hansard(records[0])
    k_records, k_media, k_links = build_ca_hansard(records[0])
    kc_records, kc_media, kc_links = build_ca_committees(records[0])
    p_records, p_media, p_links = build_parliaments(records[0])
    q_records, q_media, q_links = build_nara_uap(records[0])
    for r in records:
        if r["collection"] is None:
            r["title"] = filename_title(r["title"])
    records += h_records + o_records + dl_records + n_records + z_records + a_records + c_records + j_records + g_records + nz_records + r6_records + u_records + k_records + kc_records + p_records + q_records
    apply_dates(records)
    media += h_media + o_media + dl_media + n_media + z_media + a_media + c_media + j_media + g_media + nz_media + r6_media + u_media + k_media + kc_media + p_media + q_media
    record_media += h_links + o_links + dl_links + n_links + z_links + a_links + c_links + j_links + g_links + nz_links + r6_links + u_links + k_links + kc_links + p_links + q_links
    appearances = rows(src, "SELECT * FROM hearing_appearances ORDER BY id")
    findings = rows(src, "SELECT * FROM official_findings ORDER BY document_date")
    for f in findings:
        f["notes"] = norm(LOCAL_SAVE_NOTE.sub("", f["notes"])) if f["notes"] else None
    link_findings(findings, records, media, record_media)
    agency_reports = rows(src, "SELECT id, title, agency, url, bytes, sha256, pdf_pages, text_excerpt, "
                               "fetched_at FROM agency_reports ORDER BY id")
    aaro = rows(src, "SELECT id, title, url, area, bytes, sha256, pdf_pages, text_excerpt, fetched_at "
                     "FROM aaro_documents ORDER BY id")
    claims = rows(src, "SELECT * FROM claims ORDER BY claim_id")
    evidence = rows(src, "SELECT * FROM claim_evidence ORDER BY id")
    x_sources = rows(src, "SELECT post_id, post_url, author_username, author_id, author_name, author_type, "
                          "author_affiliation, created_at, text, lang, conversation_id, referenced_post_ids, "
                          "public_metrics_json, has_media, archive_url, captured_at, notes "
                          "FROM x_sources ORDER BY post_id")
    claim_stats, claim_records = build_claim_derived(claims, evidence, records, media, record_media, findings)
    releases = build_releases(records, media)
    search = (build_search(records, docs, doc_links, claims, findings, people, hearings) + nara_search
              + build_ocr_search(records, media, record_media))

    tables = {
        "dvids": dvids, "records": records, "media": media, "record_media": record_media,
        "media_pages": build_media_pages(media),
        "record_links": build_record_links(records, media, record_media),
        "documents": docs, "record_documents": doc_links, "people": people, "hearings": hearings,
        "hearing_appearances": appearances, "official_findings": findings,
        "agency_reports": agency_reports, "aaro_documents": aaro, "claims": claims,
        "claim_evidence": evidence, "claim_stats": claim_stats, "claim_records": claim_records,
        "x_sources": x_sources, "releases": releases, "search_fts": search,
    }
    for name, items in tables.items():
        insert(dst, name, items)

    with open(src_path, "rb") as f:
        source_sha = hashlib.file_digest(f, "sha256").hexdigest()
    latest = releases[-1]
    meta = {
        "built_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source_db_sha256": source_sha,
        "record_count": str(len(records)),
        "tranche_record_count": str(sum(1 for r in records if r["release_tranche"] is not None)),
        "nara_record_count": str(sum(1 for r in records if r["collection"] == "nara-rg615")),
        "cia_record_count": str(sum(1 for r in records if r["collection"] == "cia-ufo")),
        "dia_record_count": str(sum(1 for r in records if r["collection"] == "dia-aawsap")),
        "law_record_count": str(sum(1 for r in records if r["collection"] == "us-law")),
        "crec_record_count": str(sum(1 for r in records if r["collection"] == "congress-record")),
        "diet_record_count": str(sum(1 for r in records if r["collection"] == "japan-diet")),
        "ca_hansard_record_count": str(sum(1 for r in records if r["collection"] == "ca-hansard")),
        "ca_committees_record_count": str(sum(1 for r in records if r["collection"] == "ca-committees")),
        "uk_hansard_record_count": str(sum(1 for r in records if r["collection"] == "uk-hansard")),
        "parliaments_record_count": str(sum(1 for r in records if r["collection"] in PARLIAMENT_IDS)),
        "foreign_gov_record_count": str(sum(1 for r in records if r["collection"] in FOREIGN_GOV_IDS)),
        "fbi_record_count": str(sum(1 for r in records if r["collection"] == "fbi-vault")),
        "uk_record_count": str(sum(1 for r in records if r["collection"] == "uk-mod")),
        "ca_record_count": str(sum(1 for r in records if r["collection"] == "ca-lac")),
        "nara_uap_record_count": str(sum(1 for r in records if r["collection"] == "nara-uap")),
        "bluebook_record_count": str(sum(1 for r in records if r["collection"] == "usaf-bluebook")),
        "latest_tranche": str(latest["tranche"]),
        "latest_release_date": latest["release_date"],
        "incident_dates_corrected": str(incident_fixes),
        **{f"dates_{s}": str(sum(1 for r in records if r["incident_date_status"] == s)) for s in ("stated", "document", "estimated", "corrected")},
        "records_without_source_id": str(sum(1 for r in records if not r["record_id_raw"])),
    }
    for name, items in tables.items():
        meta[f"count_{name}"] = str(len(items))
    meta["breakdowns"] = json.dumps(build_breakdowns(records, claims, findings), ensure_ascii=False)
    meta["cases"] = json.dumps(build_cases(records, tables["record_links"], claim_records, claims, people, findings, hearings),
                               ensure_ascii=False)
    # Aggregates that only change with the data, so pages read one site_meta row instead of scanning records.
    q = lambda sql: [dict(zip(("value", "n"), r)) for r in dst.execute(sql)]
    meta["record_facets"] = json.dumps({
        "agencies": q("SELECT agency, count(*) FROM records WHERE agency IS NOT NULL GROUP BY agency ORDER BY count(*) DESC, agency"),
        "types": q("SELECT type, count(*) FROM records WHERE type IS NOT NULL GROUP BY type ORDER BY count(*) DESC, type"),
        "years": q("SELECT incident_year, count(*) FROM records WHERE incident_year IS NOT NULL GROUP BY incident_year ORDER BY incident_year"),
        "collections": q("SELECT collection, count(*) FROM records WHERE collection IS NOT NULL GROUP BY collection ORDER BY collection"),
    })
    decades = q("SELECT (incident_year / 10) * 10, count(*) FROM records GROUP BY 1 ORDER BY 1")
    meta["records_per_decade"] = json.dumps({
        "decades": [{"decade": d["value"], "n": d["n"]} for d in decades if d["value"] is not None],
        "undated": next((d["n"] for d in decades if d["value"] is None), 0),
    })
    meta["feature_ids"] = json.dumps([r[0] for r in dst.execute(
        "SELECT r.id FROM records r LEFT JOIN dvids d ON d.id = r.dvids_id "
        "WHERE r.description IS NOT NULL AND COALESCE(r.thumbnail_url, d.thumbnail) IS NOT NULL ORDER BY r.id")])
    insert(dst, "site_meta", [{"key": k, "value": v} for k, v in meta.items()])
    dst.commit()

    fk = dst.execute("PRAGMA foreign_key_check").fetchall()
    if fk:
        raise SystemExit(f"foreign key violations: {fk[:10]}")

    files, max_stmt = write_sql_chunks(dst, build / "sql")
    dst.close()
    report = {
        "source_db": src_path,
        "source_db_sha256": source_sha,
        "counts": {name: len(items) for name, items in tables.items()},
        "media_resolution": via,
        "incident_dates_corrected": incident_fixes,
        "incident_date_status": dict(Counter(r["incident_date_status"] for r in records)),
        "evidence_state": dict(Counter(s["evidence_state"] for s in claim_stats)),
        "status_basis_gap": sum(s["status_basis_gap"] for s in claim_stats),
        "sql_files": files,
        "max_statement_bytes": max_stmt,
    }
    (build / "prepare_report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    sys.exit(main())
