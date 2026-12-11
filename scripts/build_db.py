#!/usr/bin/env python3
"""Build the UAP records database from the PURSUE master CSV."""
import csv, sqlite3, re, json, hashlib, os
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV = os.path.join(ROOT, "raw", "csv", "uap-data.csv")
DB = os.path.join(ROOT, "data", "uap.db")

def norm_date(s):
    s = (s or "").strip()
    if not s:
        return None
    for fmt in ("%m/%d/%y", "%m/%d/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt).date().isoformat()
        except ValueError:
            pass
    return s

def record_id(title):
    m = re.match(r"\s*([A-Z]{2,10}-UAP-[A-Z]?\d+)", title or "")
    return m.group(1) if m else None

def main():
    os.makedirs(os.path.dirname(DB), exist_ok=True)
    con = sqlite3.connect(DB)
    con.executescript("""
    DROP TABLE IF EXISTS records;
    CREATE TABLE records (
      id INTEGER PRIMARY KEY,
      record_id TEXT,
      title TEXT NOT NULL,
      type TEXT,
      agency TEXT,
      release_date TEXT,
      release_tranche INTEGER,
      incident_date TEXT,
      incident_location TEXT,
      redacted INTEGER,
      featured INTEGER,
      description TEXT,
      document_url TEXT,
      thumbnail_url TEXT,
      image_alt TEXT,
      virin TEXT,
      dvids_video_id TEXT,
      video_title TEXT,
      video_pairing TEXT,
      pdf_pairing TEXT,
      source TEXT DEFAULT 'war.gov/UFO (PURSUE)',
      source_csv TEXT,
      ingested_at TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_records_record_id ON records(record_id);
    CREATE INDEX IF NOT EXISTS idx_records_agency ON records(agency);
    CREATE INDEX IF NOT EXISTS idx_records_release ON records(release_tranche);
    """)
    rows = list(csv.DictReader(open(CSV, newline="", encoding="utf-8-sig", errors="replace")))
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    tranche = {"5/8/26": 1, "5/22/26": 2, "6/12/26": 3, "7/10/26": 4,
               "8/7/26": 5, "9/18/26": 6, "10/23/26": 7, "11/20/26": 8, "12/11/26": 9}
    seen = {}
    n = 0
    for r in rows:
        title = (r.get("Title") or "").strip()
        if not title:
            continue
        rid = record_id(title)
        if rid:
            # keep the richest duplicate for a given record id
            key = rid
        else:
            key = hashlib.sha1(title.encode()).hexdigest()[:16]
        rec = (
            rid, title, (r.get("Type") or "").strip(), (r.get("Agency") or "").strip(),
            norm_date(r.get("Release Date")), tranche.get((r.get("Release Date") or "").strip()),
            norm_date(r.get("Incident Date")), (r.get("Incident Location") or "").strip(),
            1 if (r.get("Redaction") or "").strip().upper() == "TRUE" else 0,
            1 if (r.get("Featured") or "").strip().upper() == "YES" else 0,
            (r.get("Description Blurb") or "").strip(),
            (r.get("PDF | Image Link") or "").strip(), (r.get("Modal Image") or "").strip(),
            (r.get("Image Alt Text") or "").strip(), (r.get("Image VIRIN") or "").strip(),
            (r.get("DVIDS Video ID") or "").strip(), (r.get("Video Title") or "").strip(),
            (r.get("Video Pairing") or "").strip(), (r.get("PDF Pairing") or "").strip(),
            "war.gov/UFO (PURSUE)", os.path.basename(CSV), now,
        )
        seen[key] = rec
    for rec in seen.values():
        con.execute("""INSERT OR REPLACE INTO records
          (record_id,title,type,agency,release_date,release_tranche,incident_date,
           incident_location,redacted,featured,description,document_url,thumbnail_url,
           image_alt,virin,dvids_video_id,video_title,video_pairing,pdf_pairing,source,source_csv,ingested_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", rec)
        n += 1
    con.commit()
    print(f"inserted {n} records into {DB}")
    for row in con.execute("SELECT agency, COUNT(*) FROM records GROUP BY agency ORDER BY 2 DESC"):
        print("  ", row)
    print("min/max incident date:", con.execute("SELECT MIN(incident_date), MAX(incident_date) FROM records").fetchone())
    con.close()

if __name__ == "__main__":
    main()
