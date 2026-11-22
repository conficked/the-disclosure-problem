#!/usr/bin/env python3
"""Ingest DVIDS search results and record source provenance."""
import os, json, sqlite3, re
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "uap.db")
SEARCH = os.path.join(ROOT, "raw", "dvids", "dvids_search_all.json")

def main():
    con = sqlite3.connect(DB)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    con.executescript("""
    DROP TABLE IF EXISTS dvids_search;
    CREATE TABLE dvids_search (
      id TEXT PRIMARY KEY,
      type TEXT,
      title TEXT,
      description TEXT,
      date TEXT,
      publishdate TEXT,
      unit_name TEXT,
      branch TEXT,
      country TEXT,
      keywords TEXT,
      duration INTEGER,
      url TEXT,
      raw_json TEXT,
      fetched_at TEXT
    );
    DROP TABLE IF EXISTS sources;
    CREATE TABLE sources (
      id INTEGER PRIMARY KEY,
      name TEXT UNIQUE,
      url TEXT,
      kind TEXT,
      access_method TEXT,
      coverage TEXT,
      retrieved_at TEXT
    );
    """)
    data = json.load(open(SEARCH))
    for vid, r in data.items():
        con.execute("""INSERT OR REPLACE INTO dvids_search
          (id,type,title,description,date,publishdate,unit_name,branch,country,keywords,duration,url,raw_json,fetched_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
          (vid, r.get("type"), r.get("title"), (r.get("description") or r.get("short_description") or ""),
           r.get("date"), r.get("publishdate"), r.get("unit_name"), r.get("branch"),
           r.get("country"), r.get("keywords"), r.get("duration"), r.get("url"),
           json.dumps(r, ensure_ascii=False), now))
    srcs = [
        ("WAR.GOV PURSUE database", "https://www.war.gov/UFO/", "portal",
         "headed browser + same-origin fetch", "8 tranches, 519 records, 2026-05-08 to 2026-11-20"),
        ("WAR.GOV PURSUE document bundles", "https://www.war.gov/medialink/ufo/", "documents",
         "browser download", "8 zip bundles, 368 files, 583 PDFs incl. AppleDouble metadata files"),
        ("AARO", "https://www.aaro.mil/", "agency",
         "headed browser", "case resolution reports, records research, imagery links"),
        ("DVIDS", "https://www.dvidshub.net/", "media",
         "DVIDS API via war.gov origin", "152 PURSUE-linked assets + 191 keyword search results"),
        ("NARA UAP topics", "https://www.archives.gov/research/topics/uaps", "archive",
         "headed browser", "RG 615 and related catalog references"),
        ("FBI Vault UFO", "https://vault.fbi.gov/UFO", "archive",
         "Internet Archive mirror", "16 parts, 1,616 pages"),
    ]
    for name, url, kind, method, coverage in srcs:
        con.execute("INSERT OR REPLACE INTO sources (name,url,kind,access_method,coverage,retrieved_at) VALUES (?,?,?,?,?,?)",
                    (name, url, kind, method, coverage, now))
    con.commit()
    print("dvids_search:", con.execute("SELECT COUNT(*) FROM dvids_search").fetchone()[0])
    print("sources:", con.execute("SELECT COUNT(*) FROM sources").fetchone()[0])
    con.close()

if __name__ == "__main__":
    main()
