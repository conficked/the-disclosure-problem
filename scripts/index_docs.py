#!/usr/bin/env python3
"""Index extracted PURSUE documents: hash, size, pages, text, record mapping."""
import os, sqlite3, hashlib, re, json, sys
from datetime import datetime, timezone
from pypdf import PdfReader

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "documents")
DB = os.path.join(ROOT, "data", "uap.db")

def rid_from_name(fn):
    m = re.match(r"([A-Z]{2,10}-UAP-[A-Z]?\d+)", os.path.basename(fn))
    if m:
        return m.group(1)
    m = re.match(r"([A-Z]{2,10}-UAP-PR\d+)", os.path.basename(fn), re.I)
    return m.group(1).upper() if m else None

def sha256(p, chunk=1 << 20):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(chunk), b""):
            h.update(b)
    return h.hexdigest()

def pdf_text(p, max_pages=12):
    try:
        r = PdfReader(p)
        pages = len(r.pages)
        out = []
        for pg in r.pages[:max_pages]:
            try:
                out.append(pg.extract_text() or "")
            except Exception:
                pass
        return pages, re.sub(r"\s+", " ", "\n".join(out)).strip()[:8000]
    except Exception as e:
        return None, f"[extract_error: {e}]"

def main():
    con = sqlite3.connect(DB)
    con.executescript("""
    DROP TABLE IF EXISTS documents;
    CREATE TABLE documents (
      id INTEGER PRIMARY KEY,
      record_id TEXT,
      filename TEXT NOT NULL,
      path TEXT NOT NULL,
      release_bundle TEXT,
      ext TEXT,
      bytes INTEGER,
      sha256 TEXT,
      pdf_pages INTEGER,
      text_excerpt TEXT,
      indexed_at TEXT
    );
    CREATE INDEX idx_documents_record ON documents(record_id);
    CREATE INDEX idx_documents_sha ON documents(sha256);
    """)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    n = 0
    for dirpath, _, files in os.walk(DOCS):
        for f in sorted(files):
            if f.lower() in (".ds_store",) or f.startswith("."):
                continue
            p = os.path.join(dirpath, f)
            ext = os.path.splitext(f)[1].lower()
            size = os.path.getsize(p)
            pages, text = (None, None)
            if ext == ".pdf":
                pages, text = pdf_text(p)
            con.execute("""INSERT INTO documents
              (record_id,filename,path,release_bundle,ext,bytes,sha256,pdf_pages,text_excerpt,indexed_at)
              VALUES (?,?,?,?,?,?,?,?,?,?)""",
              (rid_from_name(f), f, os.path.relpath(p, ROOT),
               os.path.basename(dirpath), ext, size, sha256(p), pages, text, now))
            n += 1
            if n % 100 == 0:
                print("indexed", n, flush=True)
    con.commit()
    print("documents:", n)
    for row in con.execute("SELECT ext,COUNT(*),SUM(bytes) FROM documents GROUP BY ext ORDER BY 2 DESC"):
        print("  ", row[0], row[1], f"{row[2]/1e9:.2f} GB")
    print("matched record ids:", con.execute(
        "SELECT COUNT(DISTINCT record_id) FROM documents WHERE record_id IS NOT NULL").fetchone()[0])
    print("pdf pages:", con.execute("SELECT SUM(pdf_pages) FROM documents").fetchone()[0])
    print("with text >200 chars:", con.execute(
        "SELECT COUNT(*) FROM documents WHERE LENGTH(COALESCE(text_excerpt,''))>200").fetchone()[0])
    con.close()

if __name__ == "__main__":
    main()
