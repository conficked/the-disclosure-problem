#!/usr/bin/env python3
"""Ingest AARO media references and NARA catalog references."""
import os, json, sqlite3, re
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
AARO = os.path.join(ROOT, "raw", "aaro", "summary.json")
NARA = os.path.join(ROOT, "raw", "nara", "links.json")

def main():
    con = sqlite3.connect(DB)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")

    con.executescript("""
    DROP TABLE IF EXISTS aaro_media;
    CREATE TABLE aaro_media (
      id INTEGER PRIMARY KEY,
      title TEXT,
      url TEXT UNIQUE,
      kind TEXT,
      media_id TEXT,
      page TEXT,
      fetched_at TEXT
    );
    DROP TABLE IF EXISTS nara_references;
    CREATE TABLE nara_references (
      id INTEGER PRIMARY KEY,
      title TEXT,
      url TEXT UNIQUE,
      page TEXT,
      fetched_at TEXT
    );
    """)

    summary = json.load(open(AARO))
    n = 0
    for page, v in summary.items():
        for f in v.get("files", []):
            url = f["h"]
            if url.lower().endswith(".pdf"):
                continue
            kind = "video" if "dvids" in url else ("image" if re.search(r"\.(jpg|jpeg|png)$", url, re.I) else "other")
            mid = None
            m = re.search(r"dvidshub\.net/(?:video|image)/(\d+)", url)
            if m:
                mid = m.group(1)
            con.execute("""INSERT OR IGNORE INTO aaro_media (title,url,kind,media_id,page,fetched_at)
                           VALUES (?,?,?,?,?,?)""",
                        (f.get("t") or "", url, kind, mid, page, now))
            n += 1
    print("aaro media rows:", n)

    nara = json.load(open(NARA))
    m = 0
    for page, v in nara.items():
        for l in v.get("catalog_links", []):
            con.execute("""INSERT OR IGNORE INTO nara_references (title,url,page,fetched_at)
                           VALUES (?,?,?,?)""", (l.get("t") or "", l["h"], page, now))
            m += 1
    con.commit()
    print("nara references:", con.execute("SELECT COUNT(*) FROM nara_references").fetchone()[0])
    print("aaro media:", con.execute("SELECT COUNT(*) FROM aaro_media").fetchone()[0])
    con.close()

if __name__ == "__main__":
    main()
