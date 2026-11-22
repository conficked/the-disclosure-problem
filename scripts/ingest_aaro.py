#!/usr/bin/env python3
"""Ingest AARO PDFs and media references into the database."""
import os, json, sqlite3, hashlib, re
from datetime import datetime, timezone
from pypdf import PdfReader

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
PDFDIR = os.path.join(ROOT, "raw", "aaro", "pdfs")
SUMMARY = os.path.join(ROOT, "raw", "aaro", "summary.json")

def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()

def text_of(p, max_pages=15):
    try:
        r = PdfReader(p)
        chunks = []
        for pg in r.pages[:max_pages]:
            try:
                chunks.append(pg.extract_text() or "")
            except Exception:
                pass
        return len(r.pages), re.sub(r"\s+", " ", "\n".join(chunks)).strip()[:8000]
    except Exception as e:
        return None, f"[extract_error: {e}]"

def main():
    summary = json.load(open(SUMMARY))
    titles = {}
    for page, v in summary.items():
        for f in v["files"]:
            titles[f["h"]] = (f["t"], page)
    con = sqlite3.connect(DB)
    con.executescript("""
    DROP TABLE IF EXISTS aaro_documents;
    CREATE TABLE aaro_documents (
      id INTEGER PRIMARY KEY,
      title TEXT,
      url TEXT UNIQUE,
      local_path TEXT,
      area TEXT,
      bytes INTEGER,
      sha256 TEXT,
      pdf_pages INTEGER,
      text_excerpt TEXT,
      fetched_at TEXT
    );
    """)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    n = 0
    for fn in sorted(os.listdir(PDFDIR)):
        if not fn.lower().endswith(".pdf"):
            continue
        p = os.path.join(PDFDIR, fn)
        # find the source url by filename match
        url = next((u for u in titles if os.path.basename(u).replace("%20", " ") == fn), None)
        title, area = titles.get(url, (fn.rsplit(".", 1)[0], "aaro"))
        pages, text = text_of(p)
        con.execute("""INSERT OR REPLACE INTO aaro_documents
          (title,url,local_path,area,bytes,sha256,pdf_pages,text_excerpt,fetched_at)
          VALUES (?,?,?,?,?,?,?,?,?)""",
          (title, url, os.path.relpath(p, ROOT), area, os.path.getsize(p),
           sha256(p), pages, text, now))
        n += 1
    con.commit()
    print("aaro documents:", n)
    print("with text:", con.execute("SELECT COUNT(*) FROM aaro_documents WHERE LENGTH(COALESCE(text_excerpt,''))>200").fetchone()[0])

if __name__ == "__main__":
    main()
