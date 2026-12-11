#!/usr/bin/env python3
"""Add one new PURSUE tranche to data/uap.db from the war.gov CSV and the files fetched for it.

usage: ingest_tranche.py TRANCHE RELEASE_DATE STAGE_DIR
  RELEASE_DATE as written in the CSV (e.g. 12/11/26). STAGE_DIR holds uap-data.csv, files/ and
  sources.json ({file: {"official_url", "source_kind", "fetched_at", "notes"}}).
Existing tranches are left alone; records already present are skipped.
"""
import csv, json, os, re, sqlite3, subprocess, sys, hashlib, mimetypes
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_db import norm_date, record_id

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
MANIFEST = os.path.join(ROOT, "data", "media", "manifest.csv")
R2_PUBLIC = "https://pub-36b06d19ac5948c3ba8e37368cc6a57e.r2.dev"


def rid_from_name(fn):
    m = re.match(r"([A-Z]{2,10}-UAP-[A-Z]{0,3}\d+)", fn)
    return m.group(1) if m else None


def pdf_text(p, max_pages=12):
    """Same shape as index_docs.pdf_text, read with poppler instead of pypdf."""
    info = subprocess.run(["pdfinfo", p], capture_output=True, text=True).stdout
    pages = int(re.search(r"^Pages:\s+(\d+)", info, re.M).group(1))
    text = subprocess.run(["pdftotext", "-l", str(max_pages), p, "-"], capture_output=True, text=True).stdout
    return pages, re.sub(r"\s+", " ", text).strip()[:8000]


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def main(tranche, release_date, stage):
    tranche = int(tranche)
    rows = [r for r in csv.DictReader(open(os.path.join(stage, "uap-data.csv"), newline="", encoding="utf-8-sig"))
            if (r.get("Release Date") or "").strip() == release_date and (r.get("Title") or "").strip()]
    sources = json.load(open(os.path.join(stage, "sources.json")))
    con = sqlite3.connect(DB)
    have = {t for (t,) in con.execute("SELECT title FROM records")}
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    bundle = f"release_{tranche:02d}_documents"
    manifest = []
    added = 0
    for r in rows:
        title = r["Title"].strip()
        if title in have:
            continue
        rid = record_id(title)
        cur = con.execute("""INSERT INTO records
          (record_id,title,type,agency,release_date,release_tranche,incident_date,
           incident_location,redacted,featured,description,document_url,thumbnail_url,
           image_alt,virin,dvids_video_id,video_title,video_pairing,pdf_pairing,source,source_csv,ingested_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (
            rid, title, (r.get("Type") or "").strip(), (r.get("Agency") or "").strip(),
            norm_date(r.get("Release Date")), tranche,
            norm_date(r.get("Incident Date")), (r.get("Incident Location") or "").strip(),
            1 if (r.get("Redaction") or "").strip().upper() == "TRUE" else 0,
            1 if (r.get("Featured") or "").strip().upper() == "YES" else 0,
            (r.get("Description Blurb") or "").strip(),
            (r.get("PDF | Image Link") or "").strip(), (r.get("Modal Image") or "").strip(),
            (r.get("Image Alt Text") or "").strip(), (r.get("Image VIRIN") or "").strip(),
            (r.get("DVIDS Video ID") or "").strip(), (r.get("Video Title") or "").strip(),
            (r.get("Video Pairing") or "").strip(), (r.get("PDF Pairing") or "").strip(),
            "war.gov/UFO (PURSUE)", "uap-data.csv", now))
        pk = cur.lastrowid
        added += 1

        # war.gov sometimes drops the comma after the id (DOW-UAP-D277- Flying_Saucers...), so key on the id itself.
        key = re.match(r"\s*([A-Z]{2,10}-UAP-[A-Z]{0,3}\d+[A-Za-z]?)", title).group(1)
        ext = ".pdf" if r["Type"].strip() == "PDF" else ".mp4"
        fn = key + ext
        path = os.path.join(stage, "files", fn)
        if not os.path.exists(path):
            print("no file for", title)
            continue
        src = sources[fn]
        size, digest = os.path.getsize(path), sha256(path)
        mime = mimetypes.guess_type(fn)[0]
        r2 = f"{R2_PUBLIC}/{tranche:02d}/{fn}"
        con.execute("""INSERT INTO media_assets
          (record_id,filename,tranche,type,bytes,sha256,mime,official_url,source_url,source_kind,r2_url,
           github_release_url,notes,fetched_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (key, fn, tranche, r["Type"].strip(), size, digest, mime, src["official_url"], src["official_url"],
             src["source_kind"], r2, None, src.get("notes"), src["fetched_at"]))
        manifest.append([key, f"{tranche:02d}", r["Type"].strip(), fn, f"tranche-{tranche:02d}/{fn}", size, digest,
                         mime, src["official_url"], src["official_url"], src["source_kind"], r2, "", "yes",
                         src["fetched_at"], src.get("notes") or ""])
        if ext == ".pdf":
            pages, text = pdf_text(path)
            d = con.execute("""INSERT INTO documents
              (record_id,filename,path,release_bundle,ext,bytes,sha256,pdf_pages,text_excerpt,indexed_at)
              VALUES (?,?,?,?,?,?,?,?,?,?)""",
                (rid_from_name(fn), fn, f"documents/{bundle}/{fn}", bundle, ".pdf", size, digest, pages, text, now))
            con.execute("INSERT INTO record_documents (record_pk, document_id) VALUES (?, ?)", (pk, d.lastrowid))
    con.commit()
    with open(MANIFEST, "a", newline="") as f:
        csv.writer(f).writerows(manifest)
    print(f"tranche {tranche}: {len(rows)} rows in CSV, {added} records added, {len(manifest)} files")


if __name__ == "__main__":
    main(*sys.argv[1:4])
