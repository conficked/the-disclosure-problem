#!/usr/bin/env python3
"""Ingest standalone agency UAP reports (ODNI, NASA, CIA)."""
import os, sqlite3, hashlib, re
from datetime import datetime, timezone
from pypdf import PdfReader

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
DIR = os.path.join(ROOT, "raw", "agency_reports")
META = {
    "ODNI_2024_UAP_Annual_Report": ("ODNI/AARO FY2024 Consolidated Annual Report on UAP", "Office of the Director of National Intelligence", "https://archive.dni.gov/files/ODNI/documents/assessments/DOD-AARO-Consolidated-Annual-Report-on-UAP-Nov2024.pdf"),
    "NASA_UAP_Independent_Study_Final_Report": ("NASA Unidentified Anomalous Phenomena Independent Study Team Final Report", "NASA", "https://www.nasa.gov/wp-content/uploads/2023/09/uap-independent-study-team-final-report-0.pdf"),
    "CIA_Role_in_Study_of_UFOs_1947-90": ("CIA's Role in the Study of UFOs, 1947-90", "CIA", "https://www.cia.gov/resources/csi/static/cia-role-study-UFOs.pdf"),
}

def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()

def main():
    con = sqlite3.connect(DB)
    con.executescript("""
    DROP TABLE IF EXISTS agency_reports;
    CREATE TABLE agency_reports (
      id INTEGER PRIMARY KEY,
      title TEXT,
      agency TEXT,
      url TEXT,
      local_path TEXT,
      bytes INTEGER,
      sha256 TEXT,
      pdf_pages INTEGER,
      text_excerpt TEXT,
      fetched_at TEXT
    );
    """)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    n = 0
    for fn in sorted(os.listdir(DIR)):
        if not fn.lower().endswith(".pdf"):
            continue
        stem = fn[:-4]
        title, agency, url = META.get(stem, (stem, "Unknown", ""))
        p = os.path.join(DIR, fn)
        try:
            r = PdfReader(p)
            pages = len(r.pages)
            text = re.sub(r"\s+", " ", "\n".join((pg.extract_text() or "") for pg in r.pages[:15])).strip()[:8000]
        except Exception as e:
            pages, text = None, f"[extract_error: {e}]"
        con.execute("""INSERT INTO agency_reports (title,agency,url,local_path,bytes,sha256,pdf_pages,text_excerpt,fetched_at)
                       VALUES (?,?,?,?,?,?,?,?,?)""",
                    (title, agency, url, os.path.relpath(p, ROOT), os.path.getsize(p), sha256(p), pages, text, now))
        n += 1
    con.commit()
    print("agency reports:", n, "pages:", con.execute("SELECT SUM(pdf_pages) FROM agency_reports").fetchone()[0])
    con.close()

if __name__ == "__main__":
    main()
