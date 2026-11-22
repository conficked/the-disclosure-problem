#!/usr/bin/env python3
"""Ingest FBI Vault UFO PDFs (retrieved via Internet Archive mirror)."""
import os, sqlite3, hashlib, re
from datetime import datetime, timezone
from pypdf import PdfReader

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
DIR = os.path.join(ROOT, "raw", "fbi_vault")

def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()

def main():
    con = sqlite3.connect(DB)
    con.executescript("""
    DROP TABLE IF EXISTS fbi_documents;
    CREATE TABLE fbi_documents (
      id INTEGER PRIMARY KEY,
      title TEXT,
      part INTEGER,
      local_path TEXT,
      source_url TEXT,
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
        p = os.path.join(DIR, fn)
        part = int(re.search(r"(\d+)", fn).group(1))
        try:
            r = PdfReader(p)
            pages = len(r.pages)
            chunks = []
            for pg in r.pages[:15]:
                try:
                    chunks.append(pg.extract_text() or "")
                except Exception:
                    pass
            text = re.sub(r"\s+", " ", "\n".join(chunks)).strip()[:8000]
        except Exception as e:
            pages, text = None, f"[extract_error: {e}]"
        con.execute("""INSERT INTO fbi_documents
          (title,part,local_path,source_url,bytes,sha256,pdf_pages,text_excerpt,fetched_at)
          VALUES (?,?,?,?,?,?,?,?,?)""",
          (f"FBI Vault UFO Part {part:02d}", part, os.path.relpath(p, ROOT),
           f"https://vault.fbi.gov/UFO/UFO%20Part%20{part:02d}",
           os.path.getsize(p), sha256(p), pages, text, now))
        n += 1
    con.commit()
    print("fbi documents:", n)
    print("pages:", con.execute("SELECT SUM(pdf_pages) FROM fbi_documents").fetchone()[0])
    print("with text:", con.execute("SELECT COUNT(*) FROM fbi_documents WHERE LENGTH(COALESCE(text_excerpt,''))>200").fetchone()[0])

if __name__ == "__main__":
    main()
