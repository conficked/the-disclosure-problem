#!/usr/bin/env python3
"""Index downloaded RG 615 PDFs into nara_documents."""
import os, sqlite3, hashlib, re, json
from datetime import datetime, timezone
from pypdf import PdfReader

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
DIR = os.path.join(ROOT, "documents", "nara")

def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()

def main():
    con = sqlite3.connect(DB)
    con.executescript("""
    DROP TABLE IF EXISTS nara_documents;
    CREATE TABLE nara_documents (
      id INTEGER PRIMARY KEY,
      naid TEXT,
      filename TEXT,
      local_path TEXT,
      bytes INTEGER,
      sha256 TEXT,
      pdf_pages INTEGER,
      text_excerpt TEXT,
      indexed_at TEXT
    );
    CREATE INDEX idx_nara_docs_naid ON nara_documents(naid);
    """)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    n = 0
    for fn in sorted(os.listdir(DIR)):
        if not fn.lower().endswith(".pdf"):
            continue
        p = os.path.join(DIR, fn)
        naid = fn.split("_", 1)[0]
        pages, text = None, None
        try:
            r = PdfReader(p)
            pages = len(r.pages)
            chunks = []
            for pg in r.pages[:12]:
                try:
                    chunks.append(pg.extract_text() or "")
                except Exception:
                    pass
            text = re.sub(r"\s+", " ", "\n".join(chunks)).strip()[:8000]
        except Exception as e:
            text = f"[extract_error: {e}]"
        con.execute("""INSERT INTO nara_documents (naid,filename,local_path,bytes,sha256,pdf_pages,text_excerpt,indexed_at)
                       VALUES (?,?,?,?,?,?,?,?)""",
                    (naid, fn, os.path.relpath(p, ROOT), os.path.getsize(p), sha256(p), pages, text, now))
        n += 1
        if n % 100 == 0:
            print("indexed", n, flush=True)
    con.commit()
    print("nara documents:", n)
    print("pages:", con.execute("SELECT SUM(pdf_pages) FROM nara_documents").fetchone()[0])
    print("with text:", con.execute("SELECT COUNT(*) FROM nara_documents WHERE LENGTH(COALESCE(text_excerpt,''))>200").fetchone()[0])
    print("bytes:", con.execute("SELECT SUM(bytes) FROM nara_documents").fetchone()[0])
    con.close()

if __name__ == "__main__":
    main()
